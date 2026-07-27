param(
  [string]$BaseUrl = "http://localhost:3000",
  [string]$ChromePath,
  [int]$Width = 1440,
  [int]$Height = 1000,
  [int]$RenderBudgetMilliseconds = 5000,
  [int]$TimeoutSeconds = 45,
  [switch]$CheckOnly,
  [switch]$VerifyExisting
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$outputDirectory = Join-Path (Join-Path $root "docs") "screenshots"
$docsSiteOutputDirectory = Join-Path (Join-Path $root "docs-site") "screenshots"

$captures = @(
  [pscustomobject]@{ file = "home.png"; route = "/"; title = "Learner Home" }
  [pscustomobject]@{ file = "first-transaction.png"; route = "/learn/first-transaction"; title = "First Transaction" }
  [pscustomobject]@{ file = "node-details.png"; route = "/node"; title = "Node Details" }
  [pscustomobject]@{ file = "learning-path.png"; route = "/curriculum"; title = "Learning Path" }
  [pscustomobject]@{ file = "reviewer-mode.png"; route = "/capstone-demo"; title = "Reviewer Mode" }
  [pscustomobject]@{ file = "learning-library.png"; route = "/learn"; title = "Concept Library" }
)

function Resolve-ChromePath {
  param([string]$RequestedPath)

  if ($RequestedPath) {
    if (-not (Test-Path -LiteralPath $RequestedPath -PathType Leaf)) {
      throw "Chrome was not found at the requested path: $RequestedPath"
    }
    return (Resolve-Path -LiteralPath $RequestedPath).Path
  }

  $candidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
  ) | Where-Object { $_ }

  foreach ($candidate in $candidates) {
    if (Test-Path -LiteralPath $candidate -PathType Leaf) {
      return (Resolve-Path -LiteralPath $candidate).Path
    }
  }

  $command = Get-Command chrome.exe -ErrorAction SilentlyContinue
  if ($command) {
    return $command.Source
  }

  throw "Google Chrome was not found. Install Chrome or pass -ChromePath."
}

function Test-PageReady {
  param([string]$Url)

  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 10
    if ($response.StatusCode -lt 200 -or $response.StatusCode -ge 400) {
      throw "HTTP $($response.StatusCode)"
    }
  } catch {
    throw "BitScope is not ready at $Url. Start the frontend before capturing. $($_.Exception.Message)"
  }
}

function Get-PngDimensions {
  param([string]$Path)

  $stream = [System.IO.File]::OpenRead($Path)
  try {
    $header = New-Object byte[] 24
    if ($stream.Read($header, 0, $header.Length) -ne $header.Length) {
      throw "PNG header is incomplete: $Path"
    }
  } finally {
    $stream.Dispose()
  }

  $signature = @(137, 80, 78, 71, 13, 10, 26, 10)
  for ($index = 0; $index -lt $signature.Count; $index++) {
    if ($header[$index] -ne $signature[$index]) {
      throw "Chrome did not produce a PNG: $Path"
    }
  }

  $pngWidth = [System.Net.IPAddress]::NetworkToHostOrder([BitConverter]::ToInt32($header, 16))
  $pngHeight = [System.Net.IPAddress]::NetworkToHostOrder([BitConverter]::ToInt32($header, 20))
  return [pscustomobject]@{ width = $pngWidth; height = $pngHeight }
}

function Test-ExistingCaptures {
  $expectedNames = @($captures | ForEach-Object { $_.file } | Sort-Object)

  foreach ($directory in @($outputDirectory, $docsSiteOutputDirectory)) {
    if (-not (Test-Path -LiteralPath $directory -PathType Container)) {
      throw "Screenshot directory is missing: $directory"
    }
    $actualNames = @(Get-ChildItem -LiteralPath $directory -Filter "*.png" -File | ForEach-Object { $_.Name } | Sort-Object)
    $difference = Compare-Object -ReferenceObject $expectedNames -DifferenceObject $actualNames
    if ($difference) {
      throw "Unexpected screenshot inventory in $directory`: $($difference | Out-String)"
    }
  }

  foreach ($capture in $captures) {
    $primary = Join-Path $outputDirectory $capture.file
    $mirror = Join-Path $docsSiteOutputDirectory $capture.file
    foreach ($path in @($primary, $mirror)) {
      $file = Get-Item -LiteralPath $path
      if ($file.Length -lt 10000) {
        throw "Screenshot is unexpectedly small ($($file.Length) bytes): $path"
      }
      $dimensions = Get-PngDimensions -Path $path
      if ($dimensions.width -ne $Width -or $dimensions.height -ne $Height) {
        throw "Screenshot dimensions are $($dimensions.width)x$($dimensions.height), expected ${Width}x${Height}: $path"
      }
    }

    $primaryHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $primary).Hash
    $mirrorHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $mirror).Hash
    if ($primaryHash -ne $mirrorHash) {
      throw "Screenshot mirror differs for $($capture.file)"
    }
    Write-Host "$($capture.file): ${Width}x${Height} $primaryHash"
  }

  Write-Host "Existing screenshot inventory and mirrors are valid."
}

if ($VerifyExisting) {
  Test-ExistingCaptures
  exit 0
}

$resolvedChrome = Resolve-ChromePath -RequestedPath $ChromePath
$normalizedBaseUrl = $BaseUrl.TrimEnd("/")
Test-PageReady -Url $normalizedBaseUrl

Write-Host "Chrome: $resolvedChrome"
Write-Host "BitScope: $normalizedBaseUrl"
Write-Host "Viewport: ${Width}x${Height}"

if ($CheckOnly) {
  Write-Host "Screenshot prerequisites are ready."
  exit 0
}

New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
New-Item -ItemType Directory -Path $docsSiteOutputDirectory -Force | Out-Null

$temporaryRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("bitscope-screenshots-" + [guid]::NewGuid().ToString("N"))
$profileDirectory = Join-Path $temporaryRoot "chrome-profile"
$stagingDirectory = Join-Path $temporaryRoot "staging"
New-Item -ItemType Directory -Path $profileDirectory, $stagingDirectory -Force | Out-Null

try {
  foreach ($capture in $captures) {
    $target = Join-Path $stagingDirectory $capture.file
    $captureProfileDirectory = Join-Path $profileDirectory ([System.IO.Path]::GetFileNameWithoutExtension($capture.file))
    New-Item -ItemType Directory -Path $captureProfileDirectory -Force | Out-Null
    $url = "$normalizedBaseUrl$($capture.route)"
    Write-Host "Capturing $($capture.title): $url"

    $arguments = @(
      "--headless=new"
      "--disable-gpu"
      "--disable-background-networking"
      "--disable-default-apps"
      "--disable-extensions"
      "--disable-sync"
      "--force-device-scale-factor=1"
      "--no-first-run"
      "--run-all-compositor-stages-before-draw"
      "--user-data-dir=$captureProfileDirectory"
      "--virtual-time-budget=$RenderBudgetMilliseconds"
      "--window-size=$Width,$Height"
      "--screenshot=$target"
      $url
    )

    $process = Start-Process -FilePath $resolvedChrome -ArgumentList $arguments -PassThru -WindowStyle Hidden
    try {
      Wait-Process -Id $process.Id -Timeout $TimeoutSeconds -ErrorAction Stop
    } catch {
      Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
      throw "Chrome timed out after $TimeoutSeconds seconds while capturing $url"
    }

    if ($process.ExitCode -ne 0) {
      throw "Chrome exited with code $($process.ExitCode) while capturing $url"
    }
    if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
      throw "Chrome did not create $target"
    }

    $file = Get-Item -LiteralPath $target
    if ($file.Length -lt 10000) {
      throw "Screenshot is unexpectedly small ($($file.Length) bytes): $target"
    }

    $dimensions = Get-PngDimensions -Path $target
    if ($dimensions.width -ne $Width -or $dimensions.height -ne $Height) {
      throw "Screenshot dimensions are $($dimensions.width)x$($dimensions.height), expected ${Width}x${Height}: $target"
    }
  }

  foreach ($capture in $captures) {
    $source = Join-Path $stagingDirectory $capture.file
    Copy-Item -LiteralPath $source -Destination (Join-Path $outputDirectory $capture.file) -Force
    Copy-Item -LiteralPath $source -Destination (Join-Path $docsSiteOutputDirectory $capture.file) -Force
  }

  Test-ExistingCaptures
  Write-Host "Updated $($captures.Count) screenshots in docs/screenshots and docs-site/screenshots."
} finally {
  if (Test-Path -LiteralPath $temporaryRoot) {
    Remove-Item -LiteralPath $temporaryRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}
