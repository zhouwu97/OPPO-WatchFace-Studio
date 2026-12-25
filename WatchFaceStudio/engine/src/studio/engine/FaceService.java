package studio.engine;
import android.content.*;
import android.graphics.*;
import android.view.*;
import com.heytap.wearable.support.watchface.base.*;
import com.heytap.wearable.support.watchface.engine.canvas.CanvasWatchFaceEngine2;
/** Launcher bridge. The lifecycle rules here were verified on the watch in TideLab 2.3. */
public class FaceService extends WatchFaceService {
 static final String TAG="Studio";
 public WatchFaceLayout createWatchFaceView(Context c,int mode){return new Face(c,mode);}
 public static class Engine extends CanvasWatchFaceEngine2 {
  private final Face face;
  public Engine(Context c,Face f){super(c);face=f;}
  public void onMcuResourceReady(){face.resourcesReady=true;face.post(face::syncSelection);}
  public void onMcuStyleChange(){}
  public void onDrawBackLayer(Canvas c,Rect r){}
  public void onDrawFrontLayer(Canvas c){}
 }
 public static class Face extends WatchFaceLayout {
  static final int DAILY=100,HEART=101;
  final int mode;final Dial dial;final VideoLayer video;
  volatile boolean resourcesReady;
  boolean synced,frameDelivered,firstFrameSent,tapCandidate,started;
  float downX,downY;
  public Face(Context c,int m){
   super(c,m);mode=m;
   Dial d=null;VideoLayer v=null;
   try{
    FaceData f=new FaceData(c);d=new Dial(c,f);
    if(f.hasVideo()){v=new VideoLayer(c,f.background().optString("file"),f.background().optBoolean("loop"));addView(v);}
   }catch(Exception e){android.util.Log.e(TAG,"design",e);}
   dial=d;video=v;
  }
  void syncSelection(){
   // Never report a preview, a test Activity, or a detached layout as the active face.
   if(synced||mode!=0||!resourcesReady||!frameDelivered||!isAttachedToWindow()||!isShown())return;
   synced=true;
   try{setPresentWatchFace();android.util.Log.i(TAG,"selection reported");}
   catch(RuntimeException|LinkageError e){android.util.Log.w(TAG,"selection "+e.getClass().getSimpleName());}
  }
  public String getWatchFaceServiceClassName(){return FaceService.class.getName();}
  public WatchFaceEngine createEngine(Context c){return new Engine(c,this);}
  public void onComplicationDataUpdate(int id,android.os.Parcelable data){
   if(id!=DAILY&&id!=HEART||dial==null){super.onComplicationDataUpdate(id,data);return;}
   try{Health.apply(dial,id,data);postInvalidate();}
   catch(Exception|LinkageError e){android.util.Log.w(TAG,"format "+e.getClass().getSimpleName());}
  }
  public void onStart(){
   super.onStart();started=true;
   if(dial!=null)dial.shownAt=System.currentTimeMillis();
   try{
    setDefaultComplicationProvider(DAILY,8,3);setDefaultComplicationProvider(HEART,9,3);
    activateComplications(new int[]{DAILY,HEART});
   }catch(RuntimeException|LinkageError e){android.util.Log.w(TAG,"subscribe "+e);}
   syncVideo();postInvalidate();
  }
  public void onStop(){
   started=false;syncVideo();
   try{deactivateComplications(new int[]{DAILY,HEART});}catch(RuntimeException|LinkageError e){android.util.Log.w(TAG,"unsubscribe "+e);}
   super.onStop();
  }
  private int screen(){Display d=getDisplay();return d==null?Display.STATE_ON:d.getState();}
  private void syncVideo(){if(video!=null)video.setActive(started&&isAttachedToWindow()&&getWindowVisibility()==VISIBLE&&screen()==Display.STATE_ON);}
  public void onDisplayHint(int hint){
   super.onDisplayHint(hint);
   if(hint==VISIBLE){if(dial!=null)dial.shownAt=System.currentTimeMillis();invalidate();}
   syncVideo();
  }
  protected void onWindowVisibilityChanged(int v){super.onWindowVisibilityChanged(v);if(dial!=null&&v==VISIBLE)dial.shownAt=System.currentTimeMillis();syncVideo();}
  protected void onDetachedFromWindow(){if(video!=null)video.setActive(false);super.onDetachedFromWindow();}
  protected void onMeasure(int w,int h){
   super.onMeasure(w,h);
   if(video!=null)video.measure(MeasureSpec.makeMeasureSpec(getMeasuredWidth(),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(getMeasuredHeight(),MeasureSpec.EXACTLY));
  }
  protected void onLayout(boolean ch,int l,int t,int r,int b){
   super.onLayout(ch,l,t,r,b);
   if(video!=null)video.layout(0,0,r-l,b-t);
   if(dial!=null)dial.layout(0,0,r-l,b-t);
  }
  void checkMovement(float x,float y){
   if(Math.hypot(x-downX,y-downY)>=ViewConfiguration.get(getContext()).getScaledTouchSlop())tapCandidate=false;
  }
  public boolean dispatchTouchEvent(MotionEvent e){
   int a=e.getActionMasked();
   if(a==MotionEvent.ACTION_DOWN){tapCandidate=true;downX=e.getX();downY=e.getY();}
   if(a==MotionEvent.ACTION_CANCEL||e.getPointerCount()!=1)tapCandidate=false;
   if(tapCandidate){
    for(int i=0;i<e.getHistorySize();i++)checkMovement(e.getHistoricalX(i),e.getHistoricalY(i));
    checkMovement(e.getX(),e.getY());
   }
   if(a==MotionEvent.ACTION_UP){
    if(tapCandidate&&dial!=null&&!dial.ambient&&e.getEventTime()-e.getDownTime()<320)dial.tap(e.getX(),e.getY());
    tapCandidate=false;
   }
   return super.dispatchTouchEvent(e);
  }
  protected void dispatchDraw(Canvas canvas){
   if(dial==null){canvas.drawColor(Color.BLACK);return;}
   if(getWidth()<=0||getHeight()<=0)return;
   int state=screen();
   dial.ambient=state==Display.STATE_DOZE||state==Display.STATE_DOZE_SUSPEND;
   dial.videoBehind=video!=null&&!dial.ambient&&canvas.isHardwareAccelerated();
   syncVideo();
   // Only our own children are drawn; the SDK's stock layers stay out of the picture.
   if(dial.videoBehind){canvas.drawColor(Color.BLACK);drawChild(canvas,video,getDrawingTime());}
   dial.draw(canvas);
   if(!firstFrameSent&&isAttachedToWindow()&&isShown()&&state!=Display.STATE_OFF){
    firstFrameSent=true;
    post(()->{
     if(!isAttachedToWindow()){firstFrameSent=false;return;}
     try{notifyFirstFrameFinished();frameDelivered=true;syncSelection();}
     catch(RuntimeException|LinkageError e){android.util.Log.w(TAG,"first frame "+e.getClass().getSimpleName());}
    });
   }
   if(isShown()&&getWindowVisibility()==VISIBLE&&state!=Display.STATE_OFF)postInvalidateDelayed(dial.nextFrame(System.currentTimeMillis()));
  }
 }
}
