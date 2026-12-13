package com.smarttech.jobcard;

import android.Manifest;
import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class PrinterActivity extends MainActivity {
    private static final UUID SERIAL = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private static final String HOST = "smartreceiptgenerator.netlify.app";
    private static final int BLUE = Color.rgb(23, 58, 138);
    private volatile boolean busy;
    private WebView jobs, receipt;
    private boolean receiptLoaded;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        jobs = (WebView) ((ViewGroup) findViewById(android.R.id.content)).getChildAt(0);
        jobs.addJavascriptInterface(new Printer(), "Printer");
        jobs.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                // Stops the Delete button squeezing the job card's name.
                view.evaluateJavascript("document.head.insertAdjacentHTML('beforeend','<style>#list>div button+button{width:auto}</style>')", null);
            }
        });
        jobs.loadUrl("file:///android_asset/index.html");
        buildReceipt();
        buildTabs();
    }

    // Answers requests for the receipt website from files packed inside the APK.
    private WebResourceResponse bundled(Uri url) {
        String path = url.getPath();
        if (path == null) return null;
        if (path.isEmpty()) path = "/";
        if (path.endsWith("/")) path += "index.html";
        String name = HOST.equals(url.getHost()) ? "web" + path : "web/ext/" + url.getHost() + path;
        try {
            return new WebResourceResponse(mime(path), "UTF-8", getAssets().open(name));
        } catch (IOException e) {
            return null;
        }
    }

    private static String mime(String path) {
        String ext = path.substring(path.lastIndexOf('.') + 1);
        if (ext.equals("js") || ext.equals("mjs")) return "text/javascript";
        if (ext.equals("json") || ext.equals("webmanifest")) return "application/json";
        if (ext.equals("svg")) return "image/svg+xml";
        String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        return type != null ? type : "text/html";
    }

    private void buildReceipt() {
        receipt = new WebView(this);
        WebSettings settings = receipt.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        receipt.addJavascriptInterface(new ReceiptPrint(), "ReceiptPrint");
        receipt.setWebChromeClient(Build.VERSION.SDK_INT >= 26 ? jobs.getWebChromeClient() : new WebChromeClient());
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                return bundled(request.getUrl());
            }
        });
        receipt.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return bundled(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (HOST.equals(url.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException e) {
                    say("No app can open that link.");
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                view.evaluateJavascript("window.print=()=>ReceiptPrint.print()", null);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    receiptLoaded = false;
                    say("Could not open Receipt. Tap the Receipt tab to try again.");
                }
            }
        });
    }

    private void buildTabs() {
        ((ViewGroup) jobs.getParent()).removeView(jobs);
        LinearLayout root = new LinearLayout(this), tabs = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        Button first = tab(tabs, "Job card"), second = tab(tabs, "Receipt");
        first.setOnClickListener(v -> show(false, first, second));
        second.setOnClickListener(v -> show(true, first, second));
        root.addView(tabs);
        root.addView(jobs, new LinearLayout.LayoutParams(-1, 0, 1));
        root.addView(receipt, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
        show(false, first, second);
    }

    private Button tab(LinearLayout bar, String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        bar.addView(button, new LinearLayout.LayoutParams(0, -2, 1));
        return button;
    }

    private void show(boolean onReceipt, Button first, Button second) {
        jobs.setVisibility(onReceipt ? View.GONE : View.VISIBLE);
        receipt.setVisibility(onReceipt ? View.VISIBLE : View.GONE);
        paint(first, !onReceipt);
        paint(second, onReceipt);
        if (onReceipt && !receiptLoaded) {
            receiptLoaded = true;
            receipt.loadUrl("https://" + HOST + "/receipt/");
        }
    }

    private void paint(Button button, boolean on) {
        button.setBackgroundColor(on ? BLUE : Color.WHITE);
        button.setTextColor(on ? Color.WHITE : BLUE);
    }

    @Override
    public void onBackPressed() {
        if (receipt.getVisibility() == View.VISIBLE && receipt.canGoBack()) receipt.goBack();
        else super.onBackPressed();
    }

    private void say(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_LONG).show());
    }

    private void choose(byte[] data) {
        if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.BLUETOOTH_CONNECT }, 3);
            say("Allow Nearby devices, then tap print again.");
            return;
        }
        BluetoothAdapter adapter = ((BluetoothManager) getSystemService(BLUETOOTH_SERVICE)).getAdapter();
        if (adapter == null || !adapter.isEnabled()) {
            say("Turn on Bluetooth, then tap print again.");
            return;
        }
        List<BluetoothDevice> devices = new ArrayList<>(adapter.getBondedDevices());
        if (devices.isEmpty()) {
            say("Pair the printer in your phone's Bluetooth settings first.");
            return;
        }
        String[] names = new String[devices.size()];
        for (int n = 0; n < names.length; n++) names[n] = devices.get(n).getName() + "\n" + devices.get(n).getAddress();
        new AlertDialog.Builder(this)
                .setTitle("Choose your printer")
                .setItems(names, (dialog, n) -> send(devices.get(n), data))
                .show();
    }

    private void send(BluetoothDevice device, byte[] data) {
        if (busy) {
            say("Still printing.");
            return;
        }
        busy = true;
        say("Printing...");
        new Thread(() -> {
            try (BluetoothSocket socket = device.createRfcommSocketToServiceRecord(SERIAL)) {
                socket.connect();
                OutputStream out = socket.getOutputStream();
                for (int i = 0; i < data.length; i += 512) {
                    out.write(data, i, Math.min(512, data.length - i));
                    out.flush();
                    Thread.sleep(30);
                }
                Thread.sleep(2000);
            } catch (Exception e) {
                say("Could not print. Check that the printer is on and nearby.");
            } finally {
                busy = false;
            }
        }).start();
    }

    private class ReceiptPrint {
        @JavascriptInterface
        public void print() {
            runOnUiThread(() -> ((PrintManager) getSystemService(PRINT_SERVICE))
                    .print("Receipt", receipt.createPrintDocumentAdapter("Receipt"), new PrintAttributes.Builder().build()));
        }
    }

    private class Printer {
        @JavascriptInterface
        public void thermal(String base64) {
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> choose(data));
        }
    }
}
