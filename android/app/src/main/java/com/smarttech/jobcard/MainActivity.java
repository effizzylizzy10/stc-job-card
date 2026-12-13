package com.smarttech.jobcard;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String backup = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                String[] types = p.getAcceptTypes();
                boolean image = types.length > 0 && types[0].startsWith("image");
                Intent i = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(image ? "image/*" : "*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try {
                    startActivityForResult(i, 1);
                } catch (ActivityNotFoundException e) {
                    picker = null;
                    return false;
                }
                return true;
            }
        });
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        boolean ok = result == RESULT_OK && data != null;
        if (request == 1 && picker != null) {
            Uri[] out = null;
            if (ok && data.getClipData() != null) {
                out = new Uri[data.getClipData().getItemCount()];
                for (int n = 0; n < out.length; n++) out[n] = data.getClipData().getItemAt(n).getUri();
            } else if (ok && data.getData() != null) {
                out = new Uri[] { data.getData() };
            }
            picker.onReceiveValue(out);
            picker = null;
        } else if (request == 2 && ok) {
            try (OutputStream o = getContentResolver().openOutputStream(data.getData())) {
                o.write(backup.getBytes(StandardCharsets.UTF_8));
                toast("Backup saved.");
            } catch (Exception e) {
                toast("Could not save the backup.");
            }
        }
    }

    @Override
    public void onBackPressed() {
        moveTaskToBack(true);
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    private class Bridge {
        @JavascriptInterface
        public void print() {
            runOnUiThread(() -> ((PrintManager) getSystemService(PRINT_SERVICE))
                    .print("Job card", web.createPrintDocumentAdapter("Job card"), new PrintAttributes.Builder().build()));
        }

        @JavascriptInterface
        public void open(String url) {
            runOnUiThread(() -> {
                if (!url.startsWith("https://wa.me/")) return;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException e) {
                    toast("No app can open WhatsApp links.");
                }
            });
        }

        @JavascriptInterface
        public void save(String json) {
            runOnUiThread(() -> {
                backup = json;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE, "job-cards-backup.json");
                try {
                    startActivityForResult(i, 2);
                } catch (ActivityNotFoundException e) {
                    toast("No file app available.");
                }
            });
        }
    }
}
