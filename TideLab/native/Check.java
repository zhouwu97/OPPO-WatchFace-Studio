package local.ow2.tide;
public class Check extends android.app.Activity{
 public void onCreate(android.os.Bundle b){
  super.onCreate(b);
  try{
   TideService.Face f=(TideService.Face)new TideService().createWatchFaceView(this,0);
   TideService.Engine engine=(TideService.Engine)f.createEngine(this);
   engine.onMcuResourceReady();engine.onMcuStyleChange();engine.onDrawFrontLayer(new android.graphics.Canvas());
   for(java.lang.reflect.Method method:engine.getClass().getMethods()){
    if(java.lang.reflect.Modifier.isAbstract(method.getModifiers()))throw new IllegalStateException(method.toString());
   }
   android.graphics.Canvas canvas=new android.graphics.Canvas(android.graphics.Bitmap.createBitmap(372,430,android.graphics.Bitmap.Config.ARGB_8888));
   engine.onDrawBackLayer(canvas,new android.graphics.Rect(0,0,372,430));
   f.layout(0,0,372,430);f.draw(canvas);
   f.firstFrameSent=true; // No launcher bridge in the isolated test activity.
   setContentView(f);
   android.util.Log.i("TideNative","view attached");
  }catch(Throwable e){android.util.Log.e("TideNative","failed",e);finish();}
 }
}


