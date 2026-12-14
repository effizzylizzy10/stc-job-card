package com.smarttech.jobcard;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.OutputStream;
import org.json.JSONObject;

// A WebView drops files that a page downloads, so the Receipt tab's PDF is saved here.
public class SaveActivity extends PrinterActivity {
    private byte[] file;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        ViewGroup root = (ViewGroup) ((ViewGroup) findViewById(android.R.id.content)).getChildAt(0);
        WebView receipt = (WebView) root.getChildAt(2); // 0 tabs, 1 job card, 2 receipt
        receipt.addJavascriptInterface(new Saver(), "Saver");
        receipt.setDownloadListener((url, agent, disposition, type, length) -> {
            if (url.startsWith("blob:") || url.startsWith("data:"))
                receipt.evaluateJavascript("fetch(" + JSONObject.quote(url) + ").then(a=>a.blob()).then(b=>{const r=new FileReader();r.onload=()=>Saver.save(r.result.split(',')[1],b.type);r.readAsDataURL(b)})", null);
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != 4) {
            super.onActivityResult(request, result, data);
            return;
        }
        if (result != RESULT_OK || data == null || file == null) return;
        try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
            out.write(file);
            tell("File saved.");
        } catch (Exception e) {
            tell("Could not save the file.");
        }
    }

    private void tell(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    private class Saver {
        @JavascriptInterface
        public void save(String base64, String type) {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> {
                file = bytes;
                String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(type);
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(ext == null ? "application/pdf" : type)
                        .putExtra(Intent.EXTRA_TITLE, "receipt." + (ext == null ? "pdf" : ext));
                try {
                    startActivityForResult(i, 4);
                } catch (ActivityNotFoundException e) {
                    tell("No file app available.");
                }
            });
        }
    }
}
