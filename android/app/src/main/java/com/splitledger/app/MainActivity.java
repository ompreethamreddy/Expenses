package com.splitledger.app;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Parcelable;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.OutputStream;

/** SplitLedger: the web app bundled in the APK, served from a private https origin so storage is kept. */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  private static final String START = "https://" + HOST + "/assets/www/index.html";
  private static final int FILE_REQ = 7;

  private WebView web;
  private WebViewAssetLoader loader;
  private ValueCallback<Uri[]> fileCb;
  private Uri cameraUri;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    loader = new WebViewAssetLoader.Builder()
        .setDomain(HOST)
        .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
        .build();

    web = new WebView(this);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    setContentView(web);

    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    s.setBuiltInZoomControls(false);
    s.setDisplayZoomControls(false);
    s.setMediaPlaybackRequiresUserGesture(true);

    web.addJavascriptInterface(new Bridge(), "AndroidBridge");

    web.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
        return loader.shouldInterceptRequest(req.getUrl());
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
        Uri u = req.getUrl();
        if (HOST.equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;
      }
    });

    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
        if (fileCb != null) fileCb.onReceiveValue(null);
        fileCb = cb;
        cameraUri = null;
        Intent pick = params.createIntent();
        pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        boolean images = false;
        for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("image")) images = true;
        Intent chooser = Intent.createChooser(pick, images ? "Add photo" : "Choose file");
        if (images) {
          try {
            File dir = new File(getCacheDir(), "camera");
            dir.mkdirs();
            File f = new File(dir, "photo_" + System.currentTimeMillis() + ".jpg");
            cameraUri = FileProvider.getUriForFile(MainActivity.this, "com.splitledger.app.files", f);
            Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Parcelable[] { cam });
          } catch (Exception ignored) { cameraUri = null; }
        }
        try {
          startActivityForResult(chooser, FILE_REQ);
        } catch (Exception e) {
          fileCb = null;
          return false;
        }
        return true;
      }
    });

    if (state != null) web.restoreState(state);
    else web.loadUrl(START);
  }

  @Override
  protected void onActivityResult(int req, int result, Intent data) {
    super.onActivityResult(req, result, data);
    if (req != FILE_REQ || fileCb == null) return;
    Uri[] out = null;
    if (result == RESULT_OK) {
      if (data != null && data.getClipData() != null) {
        int n = data.getClipData().getItemCount();
        out = new Uri[n];
        for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
      } else if (data != null && data.getData() != null) {
        out = new Uri[] { data.getData() };
      } else if (cameraUri != null) {
        out = new Uri[] { cameraUri };
      }
    }
    fileCb.onReceiveValue(out);
    fileCb = null;
  }

  @Override
  protected void onSaveInstanceState(Bundle out) {
    super.onSaveInstanceState(out);
    web.saveState(out);
  }

  @Override
  @SuppressWarnings("deprecation")
  public void onBackPressed() {
    web.evaluateJavascript("window.__SLBack ? window.__SLBack() : false", v -> {
      if (!"true".equals(v)) MainActivity.super.onBackPressed();
    });
  }

  /** Small native helpers the web app calls when running inside the APK. */
  private class Bridge {
    @JavascriptInterface
    public void haptic() {
      runOnUiThread(() -> web.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY));
    }

    /** Saves a file to Downloads/SplitLedger. Returns "ok" or an error message. */
    @JavascriptInterface
    public String saveFile(String name, String base64, String mime) {
      try {
        byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
        cv.put(MediaStore.Downloads.MIME_TYPE, mime);
        cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SplitLedger");
        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
        if (uri == null) return "Could not create the file";
        try (OutputStream os = getContentResolver().openOutputStream(uri)) {
          if (os == null) return "Could not write the file";
          os.write(bytes);
        }
        return "ok";
      } catch (Exception e) {
        return String.valueOf(e.getMessage());
      }
    }
  }
}
