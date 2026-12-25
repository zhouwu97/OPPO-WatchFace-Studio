package local.ow2.tide;
import android.content.*;
import android.graphics.*;
import android.view.*;
import com.heytap.wearable.support.watchface.base.*;
import com.heytap.wearable.support.watchface.engine.canvas.CanvasWatchFaceEngine2;
public class TideService extends WatchFaceService {
 public WatchFaceLayout createWatchFaceView(Context c,int mode){
  android.util.Log.i("TideNative","create view "+mode);
  return new Face(c,mode);
 }
 public static class Engine extends CanvasWatchFaceEngine2 {
  private final Face face;
  public Engine(Context c,Face f){super(c);face=f;}
  public void onMcuResourceReady(){face.resourcesReady=true;face.post(face::syncSelection);}
  public void onMcuStyleChange(){android.util.Log.i("TidePower","style callback");}
  public void onDrawBackLayer(Canvas c,Rect r){}
  public void onDrawFrontLayer(Canvas c){}
 }
 public static class Face extends WatchFaceLayout {
  Dial dial;
  volatile boolean resourcesReady;
  boolean synced,frameDelivered;
  final int mode;
  public Face(Context c,int m){super(c,m);mode=m;dial=new Dial(c);}
  void syncSelection(){
   // Never report a preview, a test Activity, or a detached layout as the active face.
   if(synced || mode!=0 || !resourcesReady || !frameDelivered || !isAttachedToWindow() || !isShown())return;
   synced=true;
   try{
    setPresentWatchFace();
    android.util.Log.i("TidePower","selection reported");
   }catch(RuntimeException | LinkageError err){
    android.util.Log.w("TidePower","selection "+err.getClass().getSimpleName());
   }
  }
  public String getWatchFaceServiceClassName(){return TideService.class.getName();}
  public WatchFaceEngine createEngine(Context c){return new Engine(c,this);}
  static final int DAILY=100, HEART=101;
  public void onComplicationDataUpdate(int id,android.os.Parcelable payload){
   if(id!=DAILY && id!=HEART){super.onComplicationDataUpdate(id,payload);return;}
   try{
    Health.apply(dial,id,payload);
    postInvalidate();
   }catch(Exception | LinkageError e){
    android.util.Log.w("TideData","format "+e.getClass().getSimpleName());
   }
  }
  public void onStart(){
   super.onStart();
   try{
    setDefaultComplicationProvider(DAILY,8,3);
    setDefaultComplicationProvider(HEART,9,3);
    activateComplications(new int[]{DAILY,HEART});
    android.util.Log.i("TideData","subscribed");
   }catch(RuntimeException | LinkageError err){android.util.Log.w("TideData","subscribe "+err);}
   postInvalidate();
  }
  public void onStop(){
   try{deactivateComplications(new int[]{DAILY,HEART});}catch(RuntimeException | LinkageError err){android.util.Log.w("TideData","unsubscribe "+err);}
   super.onStop();
  }
  public void onDisplayHint(int hint){super.onDisplayHint(hint);if(hint==VISIBLE)invalidate();}
  boolean firstFrameSent,tapCandidate;
  float downX,downY;
  void checkMovement(float x,float y){
   int slop=ViewConfiguration.get(getContext()).getScaledTouchSlop();
   if(Math.hypot(x-downX,y-downY)>=slop)tapCandidate=false;
  }
  public boolean dispatchTouchEvent(MotionEvent e){
   int action=e.getActionMasked();
   if(action==MotionEvent.ACTION_DOWN){
    tapCandidate=true;downX=e.getX();downY=e.getY();
   }
   if(action==MotionEvent.ACTION_CANCEL || e.getPointerCount()!=1)tapCandidate=false;
   if(tapCandidate){
    for(int i=0;i<e.getHistorySize();i++)checkMovement(e.getHistoricalX(i),e.getHistoricalY(i));
    checkMovement(e.getX(),e.getY());
   }
   if(action==MotionEvent.ACTION_UP){
    if(tapCandidate && dial!=null && e.getEventTime()-e.getDownTime()<320){
     dial.onTouchEvent(e);invalidate();
    }
    tapCandidate=false;
   }
   return super.dispatchTouchEvent(e);
  }
  protected void dispatchDraw(Canvas canvas){
   // The dial paints the full surface. No stock background layers.
   if(dial!=null && getWidth()>0 && getHeight()>0){
    dial.layout(0,0,getWidth(),getHeight());
    Display screen=getDisplay();
    int state=screen==null?Display.STATE_ON:screen.getState();
    dial.systemAmbient=state==Display.STATE_DOZE || state==Display.STATE_DOZE_SUSPEND;
    dial.draw(canvas);
    // We draw directly, so the SDK FrontLayer cannot acknowledge presentation for us.
    if(!firstFrameSent && isAttachedToWindow() && isShown() && state!=Display.STATE_OFF){
     firstFrameSent=true;
     post(()->{
      if(!isAttachedToWindow()){firstFrameSent=false;return;}
      try{
       notifyFirstFrameFinished();
       frameDelivered=true;
       syncSelection();
       android.util.Log.i("TidePower","first frame delivered");
      }catch(RuntimeException | LinkageError err){
       android.util.Log.w("TidePower","first frame "+err.getClass().getSimpleName());
      }
     });
    }
    int period=dial.systemAmbient||dial.ambient||!dial.seconds?60000:1000;
    if(isShown() && getWindowVisibility()==VISIBLE && state!=Display.STATE_OFF)
     postInvalidateDelayed(period-System.currentTimeMillis()%period);
   }
  }
 }
}





