package com.n0shell.n0gym;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Plugin propio (sin paquete npm): archivos y enlaces que llegan desde otras apps.
        registerPlugin(IncomingPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Solo en el arranque real: al recrear la actividad (girar, tema...) el intent ya se procesó.
        if (savedInstanceState == null) IncomingPlugin.offer(getApplicationContext(), getIntent());
    }

    /* launchMode="singleTask": si n0gym ya estaba abierta, el archivo o enlace llega por aquí. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        IncomingPlugin.offer(getApplicationContext(), intent);
    }
}
