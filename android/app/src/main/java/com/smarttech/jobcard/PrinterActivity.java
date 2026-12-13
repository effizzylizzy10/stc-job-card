package com.smarttech.jobcard;

import android.Manifest;
import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class PrinterActivity extends MainActivity {
    private static final UUID SERIAL = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private volatile boolean busy;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WebView web = (WebView) ((ViewGroup) findViewById(android.R.id.content)).getChildAt(0);
        web.addJavascriptInterface(new Printer(), "Printer");
        web.loadUrl("file:///android_asset/index.html");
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

    private class Printer {
        @JavascriptInterface
        public void thermal(String base64) {
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> choose(data));
        }
    }
}
