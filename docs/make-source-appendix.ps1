# Run from the project root (D:\hospital-billing-system):
#   .\docs\make-source-appendix.ps1
# Creates docs\source_code_appendix.txt with the back end and front end source code,
# ready to paste into section 6.6 of the report.

$root = (Get-Location).Path
$out  = Join-Path $root "docs\source_code_appendix.txt"

$files = @("config/db.js", "server.js")
$files += Get-ChildItem (Join-Path $root "routes") -Filter *.js | Sort-Object Name | ForEach-Object { "routes/" + $_.Name }
$files += Get-ChildItem (Join-Path $root "public") -Recurse -Include *.html, *.js |
          Sort-Object FullName |
          ForEach-Object { $_.FullName.Substring($root.Length + 1) -replace "\\", "/" }

$lines = @()
foreach ($f in $files) {
  $path = Join-Path $root $f
  if (Test-Path $path) {
    $lines += ""
    $lines += "==================== $f ===================="
    $lines += Get-Content $path -Encoding UTF8
  } else {
    Write-Host "Skipped (not found): $f"
  }
}
$lines | Set-Content -Path $out -Encoding UTF8
Write-Host "Written: $out ($($files.Count) files)"
