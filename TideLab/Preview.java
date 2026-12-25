package local.ow2.tide;
import android.app.Activity;
import android.os.*;
import android.view.*;
import android.graphics.*;
import android.content.*;
import java.util.*;
import java.text.SimpleDateFormat;

public class Preview extends Activity {
 public void onCreate(Bundle state){super.onCreate(state);Dial d=new Dial(this);setContentView(d);
 if(getIntent().getBooleanExtra("check",false))d.post(()->{
  try{
   Bitmap bm=Bitmap.createBitmap(372,430,Bitmap.Config.ARGB_8888);
   d.layout(0,0,372,430);d.draw(new Canvas(bm));
   try(java.io.OutputStream o=openFileOutput("dial.png",0)){bm.compress(Bitmap.CompressFormat.PNG,100,o);}
   for(int y:new int[]{150,290}){
    for(int action:new int[]{0,1}){
     MotionEvent e=MotionEvent.obtain(0,0,action,240,y,0);d.dispatchTouchEvent(e);e.recycle();
    }
   }
   android.util.Log.i("TideCheck","theme="+d.theme+" seconds="+d.seconds);
   d.theme=0;d.seconds=true;d.invalidate();
  }catch(Exception ex){android.util.Log.e("TideCheck",ex.toString());}
 });}
}
class Dial extends View {
 final Paint p=new Paint(3);
 final int[] colors={0xff70f6cd,0xffff975b,0xffb7a2ff};
 final SimpleDateFormat day=new SimpleDateFormat("EEE   dd MMM",Locale.US);
 final SimpleDateFormat time=new SimpleDateFormat("HH:mm",Locale.US);
 volatile int steps=-1,heart=-1;
 boolean systemAmbient=false;
 int theme=0; boolean seconds=true, ambient=false;
 Dial(Context ctx){super(ctx);setClickable(true);}
 void label(Canvas c,String s,float x,float y,int size,int color){
  p.setColor(color);p.setTextSize(size);p.setTextAlign(Paint.Align.CENTER);
  c.drawText(s,x,y,p);
 }
 protected void onDraw(Canvas c){
  c.drawColor(Color.BLACK); c.save(); c.scale(getWidth()/372f,getHeight()/430f);
  int a=colors[theme], white=0xfff5f7ff;
  Date now=new Date();
  if(ambient||systemAmbient){
   int minute=(int)(now.getTime()/60000);
   p.setTypeface(Typeface.DEFAULT);
   label(c,time.format(now),180+4*(minute%4),235+4*((minute/4)%4),76,0xff808990);
   c.restore();
   if(isShown())postInvalidateDelayed(60000-now.getTime()%60000);
   return;
  }
  int battery=((BatteryManager)getContext().getSystemService(Context.BATTERY_SERVICE)).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
  p.setTypeface(Typeface.create("sans-serif-medium",0));
  label(c,day.format(now).toUpperCase(Locale.US),186,65,23,a);
  p.setTypeface(Typeface.create("sans-serif-condensed",1));
  label(c,time.format(now),186,202,122,white);
  p.setTypeface(Typeface.DEFAULT_BOLD);
  for(int i=0;i<60;i++){
   p.setColor(i<=(seconds?now.getTime()/1000%60:battery*0.59)?a:0xff30363a);
   float x=37+i*5; c.drawRoundRect(x,236,x+3,i%5==0?258:248,1,1,p);
  }
  label(c,(steps>=0?Integer.toString(steps):"--")+" STEPS",97,309,19,white);
  label(c,battery+"% BAT",273,309,20,a);
  for(int i=0;i<2;i++){
   int x=24+168*i; p.setColor(0xff182326);c.drawRoundRect(x,337,x+156,401,30,30,p);
   label(c,i==0?"WEATHER":(heart>0?heart+" LAST BPM":"-- BPM"),x+78,377,19,a);
  }
  c.restore();
  if(isShown())postInvalidateDelayed(1000-System.currentTimeMillis()%1000);
 }
 public boolean onTouchEvent(MotionEvent e){
  if(e.getAction()!=MotionEvent.ACTION_UP)return true;
  float x=e.getX()*372/getWidth(), y=e.getY()*430/getHeight();
  if(systemAmbient)return true;
  if(ambient||y<85)ambient=!ambient;
  else if(y<228)theme=(theme+1)%colors.length;
  else if(y>=265 && y<330 && x<186){
   try{getContext().startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
    .setClassName("com.heytap.wearable.daily","com.heytap.wearable.daily.DailyMainActivity"));}
   catch(RuntimeException ex){android.widget.Toast.makeText(getContext(),"Unavailable",0).show();}
  }
  else if(y<330)seconds=!seconds;
  else if(y>=337 && y<=401 && ((x>=24&&x<=180)||(x>=192&&x<=348))){
   String base="com.heytap.wearable.";boolean w=x<186;
   try{getContext().startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
    .setClassName(base+(w?"weather":"heartrate"),base+(w?"weather.ui.home.AttendCityActivity":"heart.view.HeartRateMainActivity")));}
   catch(RuntimeException ex){android.widget.Toast.makeText(getContext(),"Unavailable",0).show();}
  }
  invalidate();return true;
 }
}



