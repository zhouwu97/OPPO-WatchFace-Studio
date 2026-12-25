package studio.engine;
import android.app.Activity;
import android.os.Bundle;
import android.view.WindowManager;
import android.widget.FrameLayout;
/** Shows the design on the watch without selecting it as the watch face. */
public class PreviewActivity extends Activity {
 /** The watch drops the preview once the screen sleeps, and the charging screen may hide it until the watch is lifted off. */
 private static final long AWAKE=180000;
 private VideoLayer video;private Dial dial;
 private final Runnable tick=new Runnable(){public void run(){dial.invalidate();dial.postDelayed(this,dial.nextFrame(System.currentTimeMillis()));}};
 public void onCreate(Bundle b){
  super.onCreate(b);
  try{
   FaceData f=new FaceData(this);dial=new Dial(this,f);dial.ambient=getIntent().getBooleanExtra("ambient",false);FrameLayout box=new FrameLayout(this);
   if(f.hasVideo()){video=new VideoLayer(this,f.background().optString("file"),f.background().optBoolean("loop"));dial.videoBehind=true;box.addView(video);}
   box.addView(dial);setContentView(box);
   getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
   box.postDelayed(()->getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON),AWAKE);
   dial.setOnTouchListener((v,e)->{if(e.getActionMasked()==1)dial.tap(e.getX(),e.getY());return true;});
   android.util.Log.i(FaceService.TAG,"preview ready");
  }catch(Exception e){android.util.Log.e(FaceService.TAG,"preview failed",e);finish();}
 }
 protected void onResume(){super.onResume();if(dial==null)return;dial.shownAt=System.currentTimeMillis();if(video!=null)video.setActive(true);dial.post(tick);}
 protected void onPause(){if(dial!=null)dial.removeCallbacks(tick);if(video!=null)video.setActive(false);super.onPause();}
}
