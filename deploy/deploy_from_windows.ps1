param(
  [string]$HostName = "ai.xbrainnet.cn",
  [string]$User = "root",
  [string]$RemoteDir = "/opt/brainnet/BrainStorm"
)

$ErrorActionPreference = "Stop"

Push-Location (Join-Path $PSScriptRoot "..")
try {
  ssh "$User@$HostName" "mkdir -p $RemoteDir/data $RemoteDir/src $RemoteDir/deploy"
  scp package.json README.md "$User@$HostName`:$RemoteDir/"
  scp src/server.js "$User@$HostName`:$RemoteDir/src/"
  scp data/nodes.json data/tasks.json data/telemetry.json "$User@$HostName`:$RemoteDir/data/"
  scp deploy/brainstorm.service deploy/nginx.ai.xbrainnet.cn.conf "$User@$HostName`:$RemoteDir/deploy/"
  ssh "$User@$HostName" @"
cp $RemoteDir/deploy/brainstorm.service /etc/systemd/system/brainstorm.service
systemctl daemon-reload
systemctl enable --now brainstorm
if command -v nginx >/dev/null 2>&1; then
  cp $RemoteDir/deploy/nginx.ai.xbrainnet.cn.conf /etc/nginx/conf.d/ai.xbrainnet.cn.conf
  nginx -t && systemctl reload nginx
fi
curl -fsS http://127.0.0.1:8787/health
"@
}
finally {
  Pop-Location
}
