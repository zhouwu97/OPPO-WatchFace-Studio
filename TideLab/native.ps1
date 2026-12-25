$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!(Test-Path build/local.jks)){.\build.ps1}
$b="$env:ANDROID_HOME\build-tools\35.0.0"
$a="$env:ANDROID_HOME\platforms\android-33\android.jar"
function Confirm-BuildStep {if($LASTEXITCODE){throw "Build failed $LASTEXITCODE"}}
New-Item -Force -ItemType Directory build/stubs,build/nclasses,build/nres/drawable-nodpi,build/nres/values,build/tide-low/assets/configs | Out-Null
$base='com.heytap.wearable.support.watchface.base'
$defs=@{
WatchFaceService='abstract class WatchFaceService extends android.app.Service {public android.os.IBinder onBind(android.content.Intent i){return null;} public abstract WatchFaceLayout createWatchFaceView(android.content.Context c,int m);}'
WatchFaceLayout='abstract class WatchFaceLayout extends android.widget.FrameLayout {public WatchFaceLayout(android.content.Context c,int m){super(c);} public void notifyFirstFrameFinished(){} public void setPresentWatchFace(){} public void onComplicationDataUpdate(int i, android.os.Parcelable p){} public void onStart(){} public void onStop(){} public void activateComplications(int[] ids){} public void deactivateComplications(int[] ids){} public void setDefaultComplicationProvider(int slot,int id,int mode){}}'
WatchFaceEngine='class WatchFaceEngine {}'
}
foreach($k in $defs.Keys){"package $base; public "+$defs[$k] | Set-Content "build/stubs/$k.java" -Encoding ascii}
"package com.heytap.wearable.support.watchface.engine.canvas; public class CanvasWatchFaceEngine2 extends $base.WatchFaceEngine {public CanvasWatchFaceEngine2(android.content.Context c){}}" | Set-Content build/stubs/CanvasWatchFaceEngine2.java -Encoding ascii
javac --release 8 -nowarn -cp $a -d build/stubs (Get-ChildItem build/stubs/*.java).FullName
Confirm-BuildStep
javac --release 8 -nowarn -cp "$a;build/stubs" -d build/nclasses Preview.java native/Health.java native/TideService.java native/Check.java
Confirm-BuildStep
& "$b/d8.bat" --min-api 27 --lib $a --classpath build/stubs --output build (Get-ChildItem build/nclasses/local/ow2/tide/*.class).FullName
Confirm-BuildStep
.\sdk.ps1
if(!(Test-Path build/activity.apk)){
 adb pull /data/app/WatchFaceActivity/WatchFaceActivity.apk build/activity.apk
 Confirm-BuildStep
}
python native/lowpower.py
Confirm-BuildStep
python native/corners.py
Confirm-BuildStep
Copy-Item dial.png build/nres/drawable-nodpi/tide.png -Force
Copy-Item native/config.json build/tide-low/assets/configs/local.ow2.tide.TideService.json -Force
'<resources><string name="tide_name">Tide Lab</string></resources>' | Set-Content build/nres/values/strings.xml -Encoding ascii
$svc=(Get-Content discovery.xml -Raw).Replace('.Discovery','.TideService')
(Get-Content AndroidManifest.xml -Raw).Replace('android:versionCode="1"','android:versionCode="5"').Replace('android:versionName="1.0"','android:versionName="2.3"').Replace('</application>','<activity android:name=".Check" android:exported="true"/>'+$svc+'</application>') | Set-Content build/AndroidManifest.xml -Encoding ascii
& "$b/aapt.exe" package -f -M build/AndroidManifest.xml -S build/nres -A build/tide-low/assets -I $a -F build/n.apk
Confirm-BuildStep
Push-Location build
try{& "$b/aapt.exe" add n.apk classes.dex classes2.dex; Confirm-BuildStep}finally{Pop-Location}
& "$b/apksigner.bat" sign --ks build/local.jks --ks-pass pass:localTide --out build/Native.apk build/n.apk
Confirm-BuildStep





& "$b/apksigner.bat" verify build/Native.apk
Confirm-BuildStep
python native/verify.py build/Native.apk
Confirm-BuildStep

