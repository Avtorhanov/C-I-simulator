package ru.cisimulator.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;

// Оболочка сайта. Все файлы лежат в assets/www и отдаются с постоянного внутреннего адреса:
// так работают относительные пути, fetch и localStorage. Сеть для стендов не нужна.
public class MainActivity extends Activity {
 private static final String HOST = "app.ci-simulator.invalid";
 private static final int SAVE = 1;
 private static final int PICK = 2;
 private WebView web;
 private byte[] pending;
 private ValueCallback<Uri[]> picking;

 @Override protected void onCreate(Bundle state) {
  super.onCreate(state);
  web = new WebView(this);
  web.setBackgroundColor(0xff081421);
  WebSettings s = web.getSettings();
  s.setJavaScriptEnabled(true);
  s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);
  s.setAllowContentAccess(false);
  s.setTextZoom(100);
  web.addJavascriptInterface(new Bridge(), "AndroidFiles");
  web.setWebViewClient(new Site());
  web.setWebChromeClient(new Picker());
  setContentView(web);
  if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/index.html");
 }

 @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
 @Override protected void onPause() { super.onPause(); web.onPause(); }
 @Override protected void onResume() { super.onResume(); web.onResume(); }
 @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
 @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

 // Кнопка «Выбрать файл» в учебнике: системное окно выбора файлов.
 private final class Picker extends WebChromeClient {
  @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
   if (picking != null) picking.onReceiveValue(null);
   picking = done;
   Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
   i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
   try { startActivityForResult(i, PICK); } catch (RuntimeException e) { picking = null; return false; }
   return true;
  }
 }

 private final class Site extends WebViewClient {
  @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
   if (!HOST.equals(r.getUrl().getHost())) return null;
   String path = r.getUrl().getPath();
   if (path == null || path.endsWith("/")) path = path + "index.html";
   try {
    byte[] data = read("www" + path);
    if (path.endsWith(".html")) {
     // Подключаем мост сохранения файлов до скриптов страницы.
     String html = new String(data, "UTF-8").replaceFirst("<head>", "<head><script src=\"/android.js\"></script>");
     data = html.getBytes("UTF-8");
    }
    return reply(200, "OK", type(path), data);
   } catch (IOException e) {
    return reply(404, "Not Found", "text/plain", new byte[0]);
   }
  }
  @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
   Uri u = Uri.parse(url);
   if (HOST.equals(u.getHost())) return false;
   try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { say("Нет приложения для этой ссылки"); }
   return true;
  }
 }

 private static WebResourceResponse reply(int code, String text, String type, byte[] data) {
  boolean words = type.startsWith("text/") || type.endsWith("javascript") || type.endsWith("json") || type.endsWith("xml");
  return new WebResourceResponse(type, words ? "UTF-8" : null, code, text, Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(data));
 }

 private byte[] read(String name) throws IOException {
  InputStream in = getAssets().open(name);
  try {
   ByteArrayOutputStream out = new ByteArrayOutputStream();
   byte[] part = new byte[65536];
   for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
   return out.toByteArray();
  } finally { in.close(); }
 }

 private static String type(String p) {
  String e = p.substring(p.lastIndexOf('.') + 1);
  if (e.equals("html")) return "text/html";
  if (e.equals("js")) return "text/javascript";
  if (e.equals("css")) return "text/css";
  if (e.equals("json") || e.equals("webmanifest")) return "application/json";
  if (e.equals("svg")) return "image/svg+xml";
  if (e.equals("png")) return "image/png";
  if (e.equals("webp")) return "image/webp";
  return "application/octet-stream";
 }

 // CSV со стендов: выбор места сохранения показывает система.
 private final class Bridge {
  @JavascriptInterface public void save(final String name, final String mime, final String base64) {
   final byte[] data = Base64.decode(base64, Base64.DEFAULT);
   runOnUiThread(new Runnable() { @Override public void run() {
    pending = data;
    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
    i.addCategory(Intent.CATEGORY_OPENABLE);
    i.setType(mime.isEmpty() ? "application/octet-stream" : mime);
    i.putExtra(Intent.EXTRA_TITLE, name);
    try { startActivityForResult(i, SAVE); } catch (Exception e) { pending = null; say("Сохранение недоступно"); }
   }});
  }
 }

 @Override protected void onActivityResult(int request, int result, Intent data) {
  super.onActivityResult(request, result, data);
  if (request == PICK) {
   if (picking == null) return;
   Uri[] files = null;
   if (result == RESULT_OK && data != null) {
    if (data.getClipData() != null) {
     files = new Uri[data.getClipData().getItemCount()];
     for (int k = 0; k < files.length; k++) files[k] = data.getClipData().getItemAt(k).getUri();
    } else if (data.getData() != null) files = new Uri[] { data.getData() };
   }
   picking.onReceiveValue(files);
   picking = null;
   return;
  }
  if (request != SAVE) return;
  byte[] file = pending;
  pending = null;
  if (result != RESULT_OK || data == null || data.getData() == null || file == null) return;
  try {
   OutputStream out = getContentResolver().openOutputStream(data.getData());
   try { out.write(file); } finally { out.close(); }
   say("Файл сохранён");
  } catch (Exception e) { say("Не удалось сохранить файл"); }
 }

 private void say(String text) { Toast.makeText(this, text, Toast.LENGTH_SHORT).show(); }
}
