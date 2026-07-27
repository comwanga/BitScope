# Screenshot Capture

The tracked screenshots are generated from a running local BitScope frontend with Chrome's built-in headless capture mode. The process is repository-owned and does not depend on Codex, an open browser tab, or a reusable personal Chrome profile.

From the repository root:

```powershell
.\scripts\capture-screenshots.ps1
```

The command:

- checks that Chrome and `http://localhost:3000` are available;
- uses a separate fresh disposable Chrome profile for every route so navigation and scroll state cannot leak between captures;
- captures the six documented routes at `1440x1000` and device scale factor `1`;
- validates every PNG signature, file size, and pixel dimensions before publishing;
- updates both `docs/screenshots/` and `docs-site/screenshots/`; and
- removes its temporary profile and staging directory.

Use `-CheckOnly` to validate prerequisites without changing files:

```powershell
.\scripts\capture-screenshots.ps1 -CheckOnly
```

Use `-VerifyExisting` to validate the tracked inventory, dimensions, and byte-for-byte docs-site mirrors without requiring Chrome or a running frontend:

```powershell
.\scripts\capture-screenshots.ps1 -VerifyExisting
```

Useful overrides:

```powershell
.\scripts\capture-screenshots.ps1 `
  -BaseUrl http://localhost:3000 `
  -ChromePath "C:\Program Files\Google\Chrome\Application\chrome.exe" `
  -Width 1440 `
  -Height 1000
```

Capture only real local-node states. Review each updated image for credentials, private key material, personal paths, and misleading verification claims before committing it.
