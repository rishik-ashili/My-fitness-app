package ai.leanchest.coach;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keeps API keys and tokens encrypted with a key that never leaves the Android Keystore. */
final class Secrets {
    private static final String ALIAS = "coach_api_key";
    static final String GEMINI = "gemini_key";
    static final String GITHUB = "github_token";

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build());
        return g.generateKey();
    }

    static void save(Context c, String name, String value) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key());
        byte[] iv = cipher.getIV();
        byte[] ct = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        String v = Base64.encodeToString(iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
        Plan.prefs(c).edit().putString(name, v).apply();
    }

    static String load(Context c, String name) {
        String v = Plan.prefs(c).getString(name, null);
        if (v == null) return null;
        try {
            String[] p = v.split(":");
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    static boolean has(Context c, String name) {
        return Plan.prefs(c).contains(name) && load(c, name) != null;
    }

    static void clear(Context c, String name) {
        Plan.prefs(c).edit().remove(name).apply();
    }

    // The Gemini key, kept under its original name so existing installs keep it.
    static void save(Context c, String value) throws Exception { save(c, GEMINI, value); }
    static String load(Context c) { return load(c, GEMINI); }
    static boolean has(Context c) { return has(c, GEMINI); }
    static void clear(Context c) { clear(c, GEMINI); }

    private Secrets() { }
}
