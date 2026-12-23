import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const publicClient = createClient(supabaseUrl, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "");
const normPhone = (s: unknown) => {
  let p = digits(s);
  if (p.startsWith("8801")) p = "0" + p.slice(3);
  if (p.startsWith("008801")) p = "0" + p.slice(5);
  return p;
};
const validPhone = (p: string) => /^01[3-9]\d{8}$/.test(p);
const validEmail = (e: string) => /^[^\s@]+@gmail\.com$/i.test(e);
const hashCode = async (id: string, code: string) => {
  const bytes = new TextEncoder().encode(id + ":" + code + ":" + serviceKey);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
};
async function ownerFrom(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data: { user }, error } = await publicClient.auth.getUser(token);
  if (error || !user) return null;
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return profile?.role === "owner" ? user : null;
}
async function findUser(email: string) {
  const { data } = await admin.from("profiles").select("id,email").ilike("email", email).maybeSingle();
  if (!data?.id) return null;
  const { data: authData } = await admin.auth.admin.getUserById(data.id);
  return authData?.user || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Server configuration missing" }, 500);
  try {
    const body = await req.json();
    const action = String(body.action || "");
    if (action === "guest_ff_order") {
      const uid = digits(body.ff_uid), sender = normPhone(body.sender_phone);
      const packageId = String(body.package_id || ""), method = String(body.payment_method || "").toLowerCase();
      const trx = String(body.transaction_id || "").trim().replace(/\s+/g, "");
      if (!/^\d{5,20}$/.test(uid) || !validPhone(sender) || !packageId || !trx || trx.length > 120 || !["bkash","nagad"].includes(method)) return json({ error: "UID, পেমেন্ট মাধ্যম, প্রেরকের নম্বর ও TrxID সঠিকভাবে দিন।" }, 400);
      const { data: pack, error: packError } = await admin.from("ff_topup_packages").select("id,diamonds,price,title,is_active").eq("id", packageId).eq("is_active", true).maybeSingle();
      if (packError || !pack) return json({ error: "এই Diamond প্যাকেজটি এখন পাওয়া যাচ্ছে না।" }, 400);
      const [{ data: dupOrder, error: d1 }, { data: dupFf, error: d2 }] = await Promise.all([
        admin.from("orders").select("id").eq("transaction_id", trx).limit(1).maybeSingle(),
        admin.from("ff_topup_orders").select("id").eq("transaction_id", trx).limit(1).maybeSingle()
      ]);
      if (d1) throw d1; if (d2) throw d2;
      if (dupOrder || dupFf) return json({ error: "এই Transaction ID আগে ব্যবহার হয়েছে।" }, 409);
      const { data: saved, error } = await admin.from("ff_topup_orders").insert({
        customer_id: null, ff_uid: uid, package_id: pack.id, package_title: pack.title || "Free Fire Diamond",
        diamonds: pack.diamonds, amount: pack.price, payment_method: method,
        payment_sender_phone: sender, transaction_id: trx, payment_status: "pending", status: "pending"
      }).select("id,created_at").single();
      if (error) throw error;
      return json({ id: saved.id, message: "Free Fire Top-Up অর্ডার জমা হয়েছে। পেমেন্ট Admin যাচাই করবেন।" });
    }

    if (action === "service_request" || action === "complaint_submit") {
      const phone = normPhone(body.phone);
      const name = String(body.full_name || "").trim().slice(0, 100);
      const details = String(body.details || "").trim().slice(0, action === "complaint_submit" ? 2000 : 1500);
      if (!validPhone(phone) || name.length < 2 || details.length < 2) return json({ error: "নাম, সঠিক মোবাইল নম্বর ও বিস্তারিত লিখুন।" }, 400);
      const isComplaint = action === "complaint_submit";
      const topic = String(body.topic || "").trim().slice(0, 80);
      const serviceType = String(body.service_type || "").trim().slice(0, 80);
      if (isComplaint ? topic.length < 2 : serviceType.length < 2) return json({ error: "বিষয় বা সার্ভিস নির্বাচন করুন।" }, 400);
      const table = isComplaint ? "sg_complaints" : "sg_service_requests";
      const { count, error: countError } = await admin.from(table).select("id", { count: "exact", head: true }).eq("mobile_number", phone).gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());
      if (countError) throw countError;
      if ((count || 0) >= 3) return json({ error: "অনেকগুলো আবেদন জমা হয়েছে। ১০ মিনিট পর আবার চেষ্টা করুন।" }, 429);
      const record = isComplaint
        ? { full_name: name, mobile_number: phone, topic, details }
        : { full_name: name, mobile_number: phone, service_type: serviceType, details };
      const { data, error } = await admin.from(table).insert(record).select("id,created_at").single();
      if (error) throw error;
      return json({ id: data.id, created_at: data.created_at, message: isComplaint ? "অভিযোগ জমা হয়েছে।" : "সার্ভিস আবেদন জমা হয়েছে।" });
    }

    if (action === "register") {
      const phone = normPhone(body.phone), email = String(body.email || "").trim().toLowerCase();
      if (!validPhone(phone) || !validEmail(email)) return json({ error: "সঠিক বাংলাদেশি মোবাইল নম্বর ও Gmail লিখুন।" }, 400);
      const { data: old } = await admin.from("customer_access_requests").select("id,status,created_at").eq("mobile_number", phone).ilike("email", email).in("status", ["pending", "code_sent", "approved"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (old) return json({ request_id: old.id, status: old.status, message: old.status === "approved" ? "এই অ্যাকাউন্ট অনুমোদিত। অন্য ডিভাইসে লগইনের অনুরোধ দিন।" : "আপনার আবেদন আগে থেকেই জমা আছে।" });
      const { data, error } = await admin.from("customer_access_requests").insert({ request_type: "registration", mobile_number: phone, email }).select("id,status,created_at").single();
      if (error) throw error;
      return json({ request_id: data.id, status: data.status, message: "রেজিস্ট্রেশন আবেদন জমা হয়েছে। ৪৮ ঘণ্টা পর্যন্ত লগইন ছাড়াই অর্ডার করতে পারবেন।" });
    }

    if (action === "device_request") {
      const phone = normPhone(body.phone), email = String(body.email || "").trim().toLowerCase();
      if (!validPhone(phone) || !validEmail(email)) return json({ error: "সঠিক মোবাইল নম্বর ও Gmail লিখুন।" }, 400);
      const user = await findUser(email);
      if (!user || normPhone(user.user_metadata?.mobile_number || user.phone) !== phone) return json({ error: "অনুমোদিত কাস্টমার অ্যাকাউন্ট পাওয়া যায়নি।" }, 404);
      const { data, error } = await admin.from("customer_access_requests").insert({ request_type: "device_login", mobile_number: phone, email }).select("id,status").single();
      if (error) throw error;
      return json({ request_id: data.id, status: data.status, message: "লগইন যাচাই হচ্ছে... Admin-এর অনুমোদনের অপেক্ষা করুন।" });
    }

    if (action === "guest_order") {
      const phone = normPhone(body.phone);
      const email = String(body.email || "").trim().toLowerCase();
      if (!validPhone(phone)) return json({ error: "সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।" }, 400);
      const name = String(body.customer_name || "").trim().slice(0, 120);
      const address = String(body.address || "").trim().slice(0, 600);
      const district = String(body.district || "").trim();
      const method = String(body.payment_method || "cod");
      if (!name || !address || !district || !["cod", "bkash_manual", "nagad_manual", "bank_manual"].includes(method)) return json({ error: "অর্ডারের নাম, ঠিকানা, জেলা বা পেমেন্ট তথ্য অসম্পূর্ণ।" }, 400);
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const counts = new Map<string, number>();
      for (const item of rawItems) {
        const id = String(item.product_id || "");
        const qty = Number(item.quantity);
        if (!id || !Number.isInteger(qty) || qty < 1 || qty > 20) return json({ error: "কার্টের পণ্যের পরিমাণ সঠিক নয়।" }, 400);
        counts.set(id, (counts.get(id) || 0) + qty);
      }
      if (!counts.size || counts.size > 30) return json({ error: "কার্ট খালি অথবা পণ্যের সংখ্যা সীমা ছাড়িয়েছে।" }, 400);
      const { data: products, error: productError } = await admin.from("products").select("id,name,price,discount_percent,free_delivery,bogo_offer,is_active").in("id", [...counts.keys()]);
      if (productError || !products || products.length !== counts.size || products.some(p => !p.is_active)) return json({ error: "কার্টের একটি বা একাধিক পণ্য আর পাওয়া যাচ্ছে না।" }, 400);
      let originalSubtotal = 0, subtotal = 0, discountTotal = 0;
      const orderItems = products.map(p => {
        const qty = counts.get(p.id) || 0, rate = Math.min(99, Math.max(0, Number(p.discount_percent || 0)));
        const unit = Number(p.price) * (100 - rate) / 100;
        const freeQty = p.bogo_offer === "buy1get1" ? qty : p.bogo_offer === "buy2get1" ? Math.floor(qty / 2) : 0;
        originalSubtotal += Number(p.price) * qty; subtotal += unit * qty; discountTotal += Number(p.price) * qty - unit * qty;
        return { product_id: p.id, name: p.name, free_delivery: !!p.free_delivery, bogo_offer: p.bogo_offer || "none", free_quantity: freeQty, total_quantity: qty + freeQty, unit_price: unit, original_unit_price: Number(p.price), discount_percent: rate, quantity: qty };
      });
      let coupon: any = null, couponDiscount = 0, deliveryDiscount = 0;
      if (body.coupon_code) {
        const { data } = await admin.from("coupons").select("id,code,discount_type,discount_value,min_order,usage_limit,used_count,expires_at,is_active,delivery_discount_type,delivery_discount_value").eq("code", String(body.coupon_code).trim().toUpperCase()).maybeSingle();
        if (!data || !data.is_active || (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) || (data.usage_limit && data.used_count >= data.usage_limit) || subtotal < Number(data.min_order || 0)) return json({ error: "কুপনটি আর ব্যবহার করা যাচ্ছে না।" }, 400);
        coupon = data;
        couponDiscount = data.discount_type === "percent" ? Math.round(subtotal * Number(data.discount_value) / 100 * 100) / 100 : Math.min(subtotal, Number(data.discount_value));
      }
      const deliveryBase = products.every(p => !!p.free_delivery) ? 0 : district === "চট্টগ্রাম" ? 80 : 150;
      if (coupon) {
        const type = coupon.delivery_discount_type || "none", value = Number(coupon.delivery_discount_value || 0);
        deliveryDiscount = type === "free" ? deliveryBase : type === "percent" ? Math.min(deliveryBase, deliveryBase * value / 100) : type === "fixed" ? Math.min(deliveryBase, value) : 0;
      }
      const delivery = Math.max(0, deliveryBase - deliveryDiscount);
      const total = Math.max(0, subtotal - couponDiscount) + delivery;
      const { data: order, error: orderError } = await admin.from("orders").insert({
        customer_id: null, ...(validEmail(email) ? { customer_email: email } : {}), customer_name: name, phone, address,
        items: orderItems, total, delivery_charge: delivery, payment_method: method, delivery_discount: deliveryDiscount,
        ...(coupon ? { coupon_code: coupon.code, coupon_discount: couponDiscount } : {})
      }).select("id,order_number").single();
      if (orderError) throw orderError;
      if (coupon) {
        const { data: updated, error: couponError } = await admin.from("coupons").update({ used_count: Number(coupon.used_count) + 1 }).eq("id", coupon.id).eq("used_count", Number(coupon.used_count)).select("id").maybeSingle();
        if (couponError || !updated) {
          await admin.from("orders").delete().eq("id", order.id);
          return json({ error: "কুপনটি একই সময়ে অন্য অর্ডারে ব্যবহৃত হয়েছে। আবার চেষ্টা করুন।" }, 409);
        }
      }
      return json({ id: order.id, order_number: order.order_number, total, subtotal: Math.max(0, subtotal - couponDiscount), delivery, message: "অর্ডার সফলভাবে গ্রহণ করা হয়েছে।" });
    }

    if (action === "verify_code") {
      const id = String(body.request_id || ""), code = digits(body.code), phone = normPhone(body.phone), email = String(body.email || "").trim().toLowerCase();
      if (!id || !/^\d{6,8}$/.test(code) || !validPhone(phone) || !validEmail(email)) return json({ error: "মোবাইল, Gmail ও সঠিক ৬/৮ সংখ্যার কোড দিন।" }, 400);
      const { data: request, error } = await admin.from("customer_access_requests").select("*").eq("id", id).eq("request_type", "device_login").eq("status", "code_sent").maybeSingle();
      if (error || !request || request.mobile_number !== phone || request.email.toLowerCase() !== email) return json({ error: "লগইন যাচাইয়ের অনুরোধ মেলেনি।" }, 403);
      if (!request.code_expires_at || new Date(request.code_expires_at).getTime() < Date.now()) return json({ error: "কোডের মেয়াদ শেষ। নতুন কোডের অনুরোধ করুন।" }, 410);
      if (Number(request.code_attempts || 0) >= 5) return json({ error: "অনেকবার ভুল কোড দেওয়া হয়েছে। Admin-এর কাছে নতুন কোড চান।" }, 429);
      const expected = await hashCode(id, code);
      if (expected !== request.verification_code_hash) {
        await admin.from("customer_access_requests").update({ code_attempts: Number(request.code_attempts || 0) + 1 }).eq("id", id);
        return json({ error: "কোডটি সঠিক নয়। আবার চেষ্টা করুন।" }, 400);
      }
      const user = await findUser(email);
      if (!user || normPhone(user.user_metadata?.mobile_number || user.phone) !== phone) return json({ error: "কাস্টমার অ্যাকাউন্ট যাচাই করা যায়নি।" }, 403);
      const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
      if (linkError || !link?.properties?.hashed_token) throw linkError || new Error("Login link could not be created");
      const { data: verified, error: verifyError } = await publicClient.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
      if (verifyError || !verified.session) throw verifyError || new Error("Login session could not be created");
      await admin.from("customer_access_requests").update({ status: "approved", verification_code_hash: null, reviewed_at: new Date().toISOString() }).eq("id", id);
      return json({ session: verified.session, message: "Login Successful" });
    }

    if (action === "guest_order_lookup") {
      const orderId = String(body.order_id || ""), orderCode = String(body.order_number || "").replace(/^SG-/i, "").replace(/\\D/g, ""), phone = normPhone(body.phone);
      if ((!orderId && !orderCode) || !validPhone(phone)) return json({ error: "অর্ডার নম্বর ও সঠিক মোবাইল নম্বর দিন।" }, 400);
      let query = admin.from("orders").select("id,order_number,customer_name,phone,address,items,total,payment_method,payment_status,transaction_id,payment_sender_phone,status,created_at,confirmed_at,delivery_charge,coupon_code,coupon_discount,delivery_discount").eq("phone", phone);
      query = orderId ? query.eq("id", orderId) : query.eq("order_number", Number(orderCode));
      const { data: order, error } = await query.maybeSingle();
      if (error) throw error;
      if (!order) return json({ error: "এই মোবাইল নম্বরে অর্ডার পাওয়া যায়নি।" }, 404);
      return json({ order });
    }

    if (action === "guest_payment_submit") {
      const orderId = String(body.order_id || ""), phone = normPhone(body.phone), sender = normPhone(body.sender_phone);
      const trx = String(body.transaction_id || "").trim().replace(/\\s+/g, "");
      const amount = Number(body.amount), method = String(body.method || "");
      if (!orderId || !validPhone(phone) || !validPhone(sender) || !trx || trx.length > 40 || !Number.isFinite(amount) || amount <= 0 || !["bKash","Nagad","Bank"].includes(method)) return json({ error: "পেমেন্ট তথ্য সঠিকভাবে পূরণ করুন।" }, 400);
      const { data: order, error: orderError } = await admin.from("orders").select("id,phone,total,payment_method,payment_status,transaction_id").eq("id", orderId).eq("phone", phone).maybeSingle();
      if (orderError || !order) return json({ error: "অর্ডার যাচাই করা যায়নি।" }, 404);
      const expectedMethod = method === "bKash" ? "bkash_manual" : method === "Nagad" ? "nagad_manual" : "bank_manual";
      if (order.payment_method !== expectedMethod || Math.abs(Number(order.total) - amount) > 0.01) return json({ error: "অর্ডারের পেমেন্ট মাধ্যম বা টাকার পরিমাণ মিলছে না।" }, 400);
      if (order.payment_status === "paid") return json({ error: "এই অর্ডারের পেমেন্ট ইতিমধ্যে যাচাই হয়েছে।" }, 409);
      const { data: duplicate, error: duplicateError } = await admin.from("orders").select("id").eq("transaction_id", trx).neq("id", orderId).limit(1).maybeSingle();
      if (duplicateError) throw duplicateError;
      if (duplicate) return json({ error: "এই Transaction ID আগে ব্যবহার করা হয়েছে।" }, 409);
      const { error: saveError } = await admin.from("orders").update({ transaction_id: trx, payment_sender_phone: sender, payment_status: "submitted", payment_submitted_at: new Date().toISOString() }).eq("id", orderId).eq("phone", phone);
      if (saveError) throw saveError;
      return json({ message: "TrxID জমা হয়েছে — পেমেন্ট যাচাই অপেক্ষমাণ।" });
    }

    if (action === "guest_orders") {
      const requestId = String(body.request_id || ""), phone = normPhone(body.phone), email = String(body.email || "").trim().toLowerCase();
      if (!requestId || !validPhone(phone) || !validEmail(email)) return json({ error: "অর্ডার দেখার তথ্য সঠিক নয়।" }, 400);
      const { data: access } = await admin.from("customer_access_requests").select("id,mobile_number,email,request_type").eq("id", requestId).maybeSingle();
      if (!access || access.request_type !== "registration" || access.mobile_number !== phone || access.email.toLowerCase() !== email) return json({ error: "কাস্টমার যাচাই করা যায়নি।" }, 403);
      const { data: orders, error } = await admin.from("orders").select("id,order_number,customer_name,phone,address,items,total,payment_method,payment_status,transaction_id,status,created_at,confirmed_at").eq("guest_request_id", requestId).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return json({ orders: orders || [] });
    }

    const owner = await ownerFrom(req);
    if (!owner) return json({ error: "শুধু Owner Admin এই কাজ করতে পারবেন।" }, 403);

    if (action === "approve_registration") {
      const id = String(body.request_id || "");
      const { data: request, error } = await admin.from("customer_access_requests").select("*").eq("id", id).eq("request_type", "registration").maybeSingle();
      if (error || !request || request.status === "rejected") return json({ error: "আবেদন পাওয়া যায়নি বা বাতিল করা হয়েছে।" }, 404);
      let user = await findUser(request.email);
      if (!user) {
        const password = crypto.randomUUID() + crypto.randomUUID() + "aA1!";
        const { data, error: createError } = await admin.auth.admin.createUser({ email: request.email, password, email_confirm: true, user_metadata: { mobile_number: request.mobile_number, customer_registration: true } });
        if (createError) throw createError;
        user = data.user;
      }
      const { error: cpError } = await admin.from("customer_profiles").upsert({ user_id: user.id }, { onConflict: "user_id" });
      if (cpError) throw cpError;
      const { data: cp } = await admin.from("customer_profiles").select("customer_id").eq("user_id", user.id).single();
      const { error: orderLinkError } = await admin.from("orders").update({ customer_id: user.id }).eq("guest_request_id", id);
      if (orderLinkError) throw orderLinkError;
      const { error: updateError } = await admin.from("customer_access_requests").update({ status: "approved", customer_id: cp?.customer_id || null, reviewed_at: new Date().toISOString(), reviewed_by: owner.id }).eq("id", id);
      if (updateError) throw updateError;
      return json({ message: "কাস্টমার অনুমোদিত হয়েছে।", customer_id: cp?.customer_id || null });
    }

    if (action === "issue_code") {
      const id = String(body.request_id || ""), length = Number(body.length) === 8 ? 8 : 6;
      const { data: request, error } = await admin.from("customer_access_requests").select("id,request_type,status").eq("id", id).eq("request_type", "device_login").maybeSingle();
      if (error || !request || request.status !== "pending") return json({ error: "লগইন অনুরোধটি পাওয়া যায়নি বা ইতিমধ্যে প্রক্রিয়াধীন।" }, 404);
      const code = Array.from({ length }, () => Math.floor(Math.random() * 10)).join("");
      const hash = await hashCode(id, code);
      const { error: updateError } = await admin.from("customer_access_requests").update({ status: "code_sent", verification_code_hash: hash, code_expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), code_attempts: 0, reviewed_by: owner.id }).eq("id", id);
      if (updateError) throw updateError;
      return json({ code, expires_in_minutes: 10, message: "কোডটি একবারই দেখানো হবে। কাস্টমারকে নিরাপদ মাধ্যমে পাঠান।" });
    }

    if (action === "reject_request") {
      const id = String(body.request_id || "");
      const { error } = await admin.from("customer_access_requests").update({ status: "rejected", reviewed_at: new Date().toISOString(), reviewed_by: owner.id, verification_code_hash: null }).eq("id", id);
      if (error) throw error;
      return json({ message: "আবেদন বাতিল করা হয়েছে।" });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("customer-access:", e);
    return json({ error: e?.message || "সার্ভার ত্রুটি হয়েছে।" }, 500);
  }
});
