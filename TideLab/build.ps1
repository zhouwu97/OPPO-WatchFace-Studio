param([switch]$Probe,[switch]$DebugView)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$b="$env:ANDROID_HOME\build-tools\35.0.0"
$a="$env:ANDROID_HOME\platforms\android-33\android.jar"
function Check-Tool {if($LASTEXITCODE){throw "Tool failed $LASTEXITCODE"}}
New-Item -Force -ItemType Directory build | Out-Null
$m=Get-Content AndroidManifest.xml -Raw
$out='Tide.apk'
if($DebugView){$m=$m.Replace('<application ','<application android:debuggable="true" ')}
if($Probe){$m=$m.Replace('</application>',(Get-Content discovery.xml -Raw)+'</application>');$out='build/DiscoveryOnly.apk'}
$m | Set-Content build/AndroidManifest.xml -Encoding ascii
javac --release 8 -cp $a -d build Preview.java Discovery.java
Check-Tool
$classes=(Get-ChildItem build/local/ow2/tide/*.class).FullName
& "$b\d8.bat" --min-api 27 --lib $a --output build $classes
Check-Tool
& "$b\aapt.exe" package -f -M build/AndroidManifest.xml -S res -I $a -F build/raw.apk
Check-Tool
Push-Location build
try {& "$b\aapt.exe" add raw.apk classes.dex; Check-Tool} finally {Pop-Location}
if(!(Test-Path build/local.jks)){keytool -genkeypair -alias tide -keystore build/local.jks -storepass localTide -keypass localTide -keyalg RSA -dname CN=TideLab -validity 3650; Check-Tool}
& "$b\apksigner.bat" sign --ks build/local.jks --ks-pass pass:localTide --out $out build/raw.apk
Check-Tool
& "$b\apksigner.bat" verify $out
Check-Tool

