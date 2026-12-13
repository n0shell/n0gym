package com.n0shell.n0gym;

import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Lo que llega a n0gym desde otras apps:
 *   - «Abrir con n0gym» sobre un archivo .n0gym / .n0r / .json (ACTION_VIEW),
 *   - el menú Compartir hacia n0gym con un archivo o un texto con enlace (ACTION_SEND),
 *   - un enlace https://n0gym.n0shell.es/#/r/... (App Links, ACTION_VIEW).
 *
 * El archivo se copia a la caché de la app (cache/incoming/) y la web lo lee con
 * Capacitor.convertFileSrc + fetch, así no viaja en Base64 por el puente. La web llama a
 * take() al arrancar y cada vez que recibe el evento "incoming". La validación del contenido
 * la hace siempre la web (share.js / backup.js): aquí no se interpreta nada.
 */
@CapacitorPlugin(name = "Incoming")
public class IncomingPlugin extends Plugin {

    private static final long MAX_BYTES = 500L * 1024 * 1024; // igual que backup.js
    private static IncomingPlugin instance;
    private static JSObject pending;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
    }

    /** Devuelve lo pendiente ({} si no hay nada) y lo olvida, para no importarlo dos veces. */
    @PluginMethod
    public void take(PluginCall call) {
        JSObject out;
        synchronized (IncomingPlugin.class) {
            out = pending;
            pending = null;
        }
        call.resolve(out != null ? out : new JSObject());
    }

    /** Llamado desde MainActivity con el intent de arranque y con cada intent nuevo. */
    @SuppressWarnings("deprecation")
    static void offer(final Context ctx, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        Uri uri;
        String text = null;
        String source;
        if (Intent.ACTION_VIEW.equals(action)) {
            uri = intent.getData();
            source = "view";
        } else if (Intent.ACTION_SEND.equals(action)) {
            uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            CharSequence extra = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (extra != null) text = extra.toString();
            source = "send";
        } else {
            return;
        }

        if (uri != null) {
            String scheme = uri.getScheme();
            if ("http".equals(scheme) || "https".equals(scheme)) {
                deliver(textResult(uri.toString(), "link"));
                return;
            }
        }
        if (uri == null) {
            if (text != null && !text.trim().isEmpty()) deliver(textResult(text, source));
            return;
        }

        final Uri file = uri;
        new Thread(() -> deliver(copy(ctx, file))).start();
    }

    private static JSObject textResult(String text, String source) {
        JSObject r = new JSObject();
        r.put("kind", "text");
        r.put("source", source);
        r.put("text", text);
        return r;
    }

    private static JSObject error(String message) {
        JSObject r = new JSObject();
        r.put("kind", "error");
        r.put("message", message);
        return r;
    }

    private static String displayName(Context ctx, Uri uri) {
        String name = null;
        if ("content".equals(uri.getScheme())) {
            try (Cursor c = ctx.getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
                if (c != null && c.moveToFirst()) name = c.getString(0);
            } catch (Exception ignored) {
                // sin nombre: se usa uno genérico
            }
        }
        if (name == null) name = uri.getLastPathSegment();
        if (name == null || name.trim().isEmpty()) name = "n0gym";
        // solo el nombre, sin rutas ni caracteres raros
        name = name.replaceAll(".*[/\\\\]", "").replaceAll("[^\\p{L}\\p{N}._ -]", "_");
        return name.length() > 80 ? name.substring(name.length() - 80) : name;
    }

    private static JSObject copy(Context ctx, Uri uri) {
        File dir = new File(ctx.getCacheDir(), "incoming");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete(); // solo se guarda el último
        if (!dir.exists() && !dir.mkdirs()) return error("mkdir");

        String name = displayName(ctx, uri);
        File out = new File(dir, "incoming-" + System.currentTimeMillis());
        try (InputStream in = ctx.getContentResolver().openInputStream(uri);
             OutputStream os = new FileOutputStream(out)) {
            if (in == null) return error("open");
            byte[] buf = new byte[64 * 1024];
            long total = 0;
            int n;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > MAX_BYTES) {
                    os.close();
                    out.delete();
                    return error("too large");
                }
                os.write(buf, 0, n);
            }
        } catch (Exception e) {
            out.delete();
            return error(String.valueOf(e.getMessage()));
        }

        JSObject r = new JSObject();
        r.put("kind", "file");
        r.put("path", out.getAbsolutePath());
        r.put("name", name);
        return r;
    }

    private static void deliver(JSObject result) {
        IncomingPlugin target;
        synchronized (IncomingPlugin.class) {
            pending = result;
            target = instance;
        }
        // retainUntilConsumed: si la web aún no escucha, el aviso se guarda hasta que lo haga
        if (target != null) target.notifyListeners("incoming", new JSObject(), true);
    }
}
