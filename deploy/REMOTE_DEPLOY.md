# Remote Deploy

Run from Windows PowerShell:

```powershell
cd BrainStorm
.\deploy\deploy_from_windows.ps1
```

The script uses the system `ssh` and `scp` clients and will ask for the server password interactively.

After it finishes:

```powershell
Invoke-WebRequest -UseBasicParsing http://ai.xbrainnet.cn/health
```

Expected response:

```json
{
  "ok": true,
  "service": "BrainStorm",
  "nodes": 50,
  "tasks": 0
}
```
