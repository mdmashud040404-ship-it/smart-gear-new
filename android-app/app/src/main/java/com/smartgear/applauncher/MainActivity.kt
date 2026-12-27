package com.smartgear.applauncher

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.GridLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {
    data class AppShortcut(val title: String, val icon: String, val packageName: String)
    private val shortcuts = listOf(
        AppShortcut("EasyShare", "🔄", "com.vivo.easyshare"),
        AppShortcut("Quick Share", "📤", "com.google.android.gms"),
        AppShortcut("Activity Launcher", "🧭", "de.szalkowski.activitylauncher"),
        AppShortcut("YouTube", "▶️", "com.google.android.youtube"),
        AppShortcut("Gmail", "✉️", "com.google.android.gm"),
        AppShortcut("Google Maps", "📍", "com.google.android.apps.maps"),
        AppShortcut("Settings", "⚙️", "com.android.settings"),
        AppShortcut("Calculator", "🧮", "com.google.android.calculator")
    )
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(18, 28, 18, 20)
            setBackgroundColor(Color.rgb(6, 19, 38))
        }
        val heading = TextView(this).apply {
            text = "SMART GEAR\\nAPP CENTER"
            textSize = 28f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(12, 12, 12, 8)
        }
        val subtitle = TextView(this).apply {
            text = "ফোনে ইনস্টল করা অ্যাপ খুলুন"
            textSize = 15f
            setTextColor(Color.rgb(180, 235, 245))
            gravity = Gravity.CENTER
            setPadding(8, 4, 8, 20)
        }
        val grid = GridLayout(this).apply { columnCount = 2; useDefaultMargins = true }
        shortcuts.forEach { shortcut ->
            val button = Button(this).apply {
                text = "${shortcut.icon}\\n${shortcut.title}\\nOPEN"
                textSize = 16f
                isAllCaps = false
                setTextColor(Color.WHITE)
                setBackgroundColor(Color.rgb(20, 95, 135))
                setOnClickListener { openShortcut(shortcut) }
            }
            val params = GridLayout.LayoutParams().apply {
                width = 0
                height = dp(104)
                columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                setMargins(dp(5), dp(5), dp(5), dp(5))
            }
            grid.addView(button, params)
        }
        root.addView(heading, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(subtitle)
        root.addView(grid, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val note = TextView(this).apply {
            text = "অ্যাপটি ফোনে ইনস্টল না থাকলে খুলবে না। Android-এর নিরাপত্তা সীমাবদ্ধতা প্রযোজ্য।"
            textSize = 12f
            setTextColor(Color.LTGRAY)
            gravity = Gravity.CENTER
            setPadding(8, 16, 8, 4)
        }
        root.addView(note)
        setContentView(root)
    }
    private fun openShortcut(app: AppShortcut) {
        try {
            if (app.packageName == "com.android.settings") {
                startActivity(Intent(android.provider.Settings.ACTION_SETTINGS))
                return
            }
            val launchIntent = packageManager.getLaunchIntentForPackage(app.packageName)
            if (launchIntent == null) {
                Toast.makeText(this, "${app.title} ইনস্টল নেই অথবা চালু করার অনুমতি নেই", Toast.LENGTH_LONG).show()
            } else startActivity(launchIntent)
        } catch (_: Exception) {
            Toast.makeText(this, "${app.title} খোলা যায়নি", Toast.LENGTH_LONG).show()
        }
    }
    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
