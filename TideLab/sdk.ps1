New-Item -Force -ItemType Directory build/sdk | Out-Null
if(!(Test-Path "$env:TEMP/ow2classic.apk")){
 adb pull /system/app/WatchFaceClassic/WatchFaceClassic.apk "$env:TEMP/ow2classic.apk"
}
if((Get-FileHash "$env:TEMP/ow2classic.apk").Hash -ne "4BD9FC9189636639131AE62BD8E31509CAB3D2AF541986E7D8A80D31A1E64E71"){throw "Different SDK version"}
$lib="$env:ANDROID_HOME/cmdline-tools/latest/lib/external"
$cp=((Get-ChildItem $lib -Recurse -Filter '*.jar' | Where-Object Name -Match '^(smali-dexlib2|guava-|failureaccess|jsr305|j2objc|checker-qual)').FullName -join ';')
javac -cp $cp -d build/sdk native/LocalSdk.java
if($LASTEXITCODE){throw 'compile'}
java -cp "build/sdk;$cp" LocalSdk "$env:TEMP/ow2classic.apk" build/classes2.dex
if($LASTEXITCODE){throw 'sdk'}

