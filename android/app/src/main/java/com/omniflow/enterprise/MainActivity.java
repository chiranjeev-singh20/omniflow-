package com.omniflow.enterprise;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends AppCompatActivity {

    private static final String APP_URL = "https://appassets.androidplatform.net/assets/www/index.html";

    private WebView webView;
    private ValueCallback<Uri[]> pendingFileCallback;
    private Uri pendingCameraUri;
    private File pendingCameraFile;
    private PermissionRequest pendingWebPermissionRequest;

    private final ActivityResultLauncher<String[]> permissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), result -> {
                if (pendingWebPermissionRequest != null) {
                    boolean cameraGranted = Boolean.TRUE.equals(result.get(Manifest.permission.CAMERA))
                            || hasPermission(Manifest.permission.CAMERA);
                    boolean audioGranted = Boolean.TRUE.equals(result.get(Manifest.permission.RECORD_AUDIO))
                            || hasPermission(Manifest.permission.RECORD_AUDIO);

                    List<String> grantedResources = new ArrayList<>();
                    for (String res : pendingWebPermissionRequest.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && cameraGranted) {
                            grantedResources.add(res);
                        } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && audioGranted) {
                            grantedResources.add(res);
                        }
                    }

                    if (!grantedResources.isEmpty()) {
                        pendingWebPermissionRequest.grant(grantedResources.toArray(new String[0]));
                    } else {
                        pendingWebPermissionRequest.deny();
                    }
                    pendingWebPermissionRequest = null;
                }
            });

    private final ActivityResultLauncher<Intent> fileChooserLauncher =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
                if (pendingFileCallback == null) return;

                Uri[] results = null;
                if (result.getResultCode() == Activity.RESULT_OK) {
                    Intent data = result.getData();
                    if (data != null && (data.getData() != null || data.getClipData() != null)) {
                        results = WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), data);
                    } else if (pendingCameraUri != null) {
                        results = new Uri[]{pendingCameraUri};
                    }
                }

                pendingFileCallback.onReceiveValue(results);
                pendingFileCallback = null;
                if (results == null) {
                    cleanupTempCameraFile();
                }
            });

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Nullable
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> handleWebPermissionRequest(request));
            }

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams
            ) {
                if (pendingFileCallback != null) {
                    pendingFileCallback.onReceiveValue(null);
                }
                pendingFileCallback = filePathCallback;
                launchFileOrCameraChooser(fileChooserParams);
                return true;
            }
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });

        requestRuntimePermissionsIfNeeded();
        webView.loadUrl(APP_URL);
    }

    private boolean hasPermission(String permission) {
        return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestRuntimePermissionsIfNeeded() {
        List<String> needed = new ArrayList<>();
        if (!hasPermission(Manifest.permission.CAMERA)) {
            needed.add(Manifest.permission.CAMERA);
        }
        if (!hasPermission(Manifest.permission.RECORD_AUDIO)) {
            needed.add(Manifest.permission.RECORD_AUDIO);
        }
        if (!needed.isEmpty()) {
            permissionLauncher.launch(needed.toArray(new String[0]));
        }
    }

    private void handleWebPermissionRequest(@NonNull PermissionRequest request) {
        List<String> androidPermsNeeded = new ArrayList<>();
        List<String> immediatelyGranted = new ArrayList<>();

        for (String res : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                if (hasPermission(Manifest.permission.CAMERA)) {
                    immediatelyGranted.add(res);
                } else {
                    androidPermsNeeded.add(Manifest.permission.CAMERA);
                }
            } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                if (hasPermission(Manifest.permission.RECORD_AUDIO)) {
                    immediatelyGranted.add(res);
                } else {
                    androidPermsNeeded.add(Manifest.permission.RECORD_AUDIO);
                }
            }
        }

        if (androidPermsNeeded.isEmpty()) {
            if (!immediatelyGranted.isEmpty()) {
                request.grant(immediatelyGranted.toArray(new String[0]));
            } else {
                request.deny();
            }
        } else {
            pendingWebPermissionRequest = request;
            permissionLauncher.launch(androidPermsNeeded.toArray(new String[0]));
        }
    }

    private void launchFileOrCameraChooser(FileChooserParams params) {
        cleanupTempCameraFile();
        Intent captureIntent = null;

        if (hasPermission(Manifest.permission.CAMERA)) {
            try {
                pendingCameraFile = File.createTempFile("omniflow_scan_", ".jpg", getCacheDir());
                pendingCameraUri = FileProvider.getUriForFile(
                        this,
                        getPackageName() + ".fileprovider",
                        pendingCameraFile
                );
                captureIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                captureIntent.putExtra(MediaStore.EXTRA_OUTPUT, pendingCameraUri);
                captureIntent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (IOException ignored) {
                cleanupTempCameraFile();
            }
        }

        if (params.isCaptureEnabled() && captureIntent != null) {
            fileChooserLauncher.launch(captureIntent);
            return;
        }

        Intent contentIntent = new Intent(Intent.ACTION_GET_CONTENT);
        contentIntent.addCategory(Intent.CATEGORY_OPENABLE);
        contentIntent.setType("*/*");
        contentIntent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                "image/*",
                "application/pdf",
                "text/plain",
                "text/csv",
                "application/json"
        });

        Intent chooser = Intent.createChooser(contentIntent, "Select Document or Camera");
        if (captureIntent != null) {
            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{captureIntent});
        }
        fileChooserLauncher.launch(chooser);
    }

    private void cleanupTempCameraFile() {
        pendingCameraUri = null;
        if (pendingCameraFile != null && pendingCameraFile.exists()) {
            //noinspection ResultOfMethodCallIgnored
            pendingCameraFile.delete();
        }
        pendingCameraFile = null;
    }

    @Override
    protected void onDestroy() {
        cleanupTempCameraFile();
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
