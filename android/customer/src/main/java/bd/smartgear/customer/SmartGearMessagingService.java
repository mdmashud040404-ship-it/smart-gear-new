package bd.smartgear.customer;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
public class SmartGearMessagingService extends FirebaseMessagingService {
 private static final String CHANNEL_ID = "smart_gear_order_updates";
 @Override public void onNewToken(String token) { getSharedPreferences("smart_gear_customer", MODE_PRIVATE).edit().putString("fcm_token", token).apply(); }
 @Override public void onMessageReceived(RemoteMessage message) {
  String title = message.getNotification()!=null && message.getNotification().getTitle()!=null ? message.getNotification().getTitle() : message.getData().getOrDefault("title","SMART GEAR");
  String body = message.getNotification()!=null && message.getNotification().getBody()!=null ? message.getNotification().getBody() : message.getData().getOrDefault("body","আপনার অর্ডারের আপডেট এসেছে।");
  NotificationManager manager = getSystemService(NotificationManager.class);
  if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(CHANNEL_ID,"অর্ডার আপডেট",NotificationManager.IMPORTANCE_DEFAULT));
  Intent open = new Intent(this, MainActivity.class); open.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent pending = PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
  manager.notify((int)(System.currentTimeMillis() & 0x7fffffff),new NotificationCompat.Builder(this,CHANNEL_ID).setSmallIcon(R.mipmap.ic_launcher).setContentTitle(title).setContentText(body).setStyle(new NotificationCompat.BigTextStyle().bigText(body)).setAutoCancel(true).setContentIntent(pending).build());
 }
}