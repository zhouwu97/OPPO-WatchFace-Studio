package studio.engine;
import android.content.*;
import android.graphics.*;
import android.os.BatteryManager;
import android.view.View;
import java.util.*;
import org.json.*;
/** Draws a design. Keep every formula in step with frontend/src/render.ts. */
final class Dial extends View {
 static final long EFFECT_MS=6000;
 final FaceData face;
 final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
 volatile int steps=-1,heart=-1;
 boolean ambient,videoBehind;
 long shownAt=System.currentTimeMillis();
 private int battery=-1;private long batteryAt;
 private final Calendar cal=Calendar.getInstance();
 private static final String[] WEEK={"日","一","二","三","四","五","六"};
 Dial(Context c,FaceData f){super(c);face=f;}

 /** Delay until the next frame, or -1 when only the next minute matters. */
 long nextFrame(long now){
  if(ambient)return 60000-now%60000;
  boolean second=false,moving=false;
  for(int i=0;i<face.layers.length();i++){
   JSONObject l=face.layers.optJSONObject(i);if(l==null||l.optBoolean("hidden"))continue;
   String b=l.optString("bind");
   if(b.equals("time.second")||l.optString("format").contains("s")&&b.equals("time.now")||l.optString("type").equals("hands")&&l.optBoolean("showSecond",true))second=true;
   String e=l.optString("effect","none");
   if(!e.equals("none")&&(l.optBoolean("effectLoop")||now-shownAt<EFFECT_MS))moving=true;
  }
  if(moving)return 40;
  return second?1000-now%1000:60000-now%60000;
 }
 private Integer number(String bind){
  int v;
  switch(bind){
   case "battery.percent":
    if(System.currentTimeMillis()-batteryAt>30000){
     battery=((BatteryManager)getContext().getSystemService(Context.BATTERY_SERVICE)).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
     batteryAt=System.currentTimeMillis();
    }
    v=battery;break;
   case "activity.steps":v=steps;break;
   case "heart.last":v=heart;break;
   case "time.second":v=cal.get(Calendar.SECOND);break;
   default:return null;
  }
  return v<0||v==0&&bind.equals("heart.last")?null:v;
 }
 private static String two(int n){return n<10?"0"+n:Integer.toString(n);}
 private String time(String f){
  int h=cal.get(Calendar.HOUR_OF_DAY),h12=h%12==0?12:h%12;StringBuilder o=new StringBuilder();
  for(int i=0;i<f.length();){
   char c=f.charAt(i);int n=1;while(i+n<f.length()&&f.charAt(i+n)==c)n++;
   int w=cal.get(Calendar.DAY_OF_WEEK)-1;
   switch(c){
    case 'H':o.append(n>1?two(h):""+h);break;
    case 'h':o.append(n>1?two(h12):""+h12);break;
    case 'm':o.append(two(cal.get(Calendar.MINUTE)));break;
    case 's':o.append(two(cal.get(Calendar.SECOND)));break;
    case 'M':o.append(n>1?two(cal.get(Calendar.MONTH)+1):""+(cal.get(Calendar.MONTH)+1));break;
    case 'd':o.append(n>1?two(cal.get(Calendar.DAY_OF_MONTH)):""+cal.get(Calendar.DAY_OF_MONTH));break;
    case 'E':o.append(n>3?"星期":"周").append(WEEK[w]);break;
    case 'a':o.append(h<12?"上午":"下午");break;
    default:for(int k=0;k<n;k++)o.append(c);
   }
   i+=n;
  }
  return o.toString();
 }
 private String value(JSONObject l){
  String b=l.optString("bind");
  if(b.isEmpty()||l.isNull("bind"))return l.optString("text");
  if(b.equals("time.now"))return time(l.optString("format","HH:mm"));
  Integer v=number(b);
  if(v==null)return l.optString("empty","--");
  return l.optString("format","{value}").replace("{value:,}",String.format(Locale.US,"%,d",v)).replace("{value}",v.toString());
 }
 private void text(Canvas c,String s,JSONObject l,float y,float size,int color){
  p.setStyle(Paint.Style.FILL);p.setTypeface(face.font(l.optString("font","label")));p.setTextSize(size);
  String a=l.optString("align","center");
  p.setTextAlign(a.equals("left")?Paint.Align.LEFT:a.equals("right")?Paint.Align.RIGHT:Paint.Align.CENTER);
  int alpha=p.getAlpha();p.setColor(color);p.setAlpha(alpha*Color.alpha(color)/255);
  c.drawText(s,(float)l.optDouble("x"),y,p);p.setAlpha(alpha);
 }
 /** Centre of a layer, used as the origin for effects. */
 private float[] center(JSONObject l){
  float x=(float)l.optDouble("x",186),y=(float)l.optDouble("y",215);
  switch(l.optString("type")){
   case "text":return new float[]{x,y-(float)l.optDouble("size",30)*.36f};
   case "image":return new float[]{x+(float)l.optDouble("w")/2,y+(float)l.optDouble("h")/2};
   default:return new float[]{x,y};
  }
 }
 /** Same curve as effectAt() in render.ts: {scale, alpha, degrees}. */
 private float[] effect(JSONObject l,long now){
  String e=l.optString("effect","none");long t=now-shownAt;
  if(ambient||e.equals("none")||!l.optBoolean("effectLoop")&&t>=EFFECT_MS)return new float[]{1,1,0};
  double s=t/1000.0;
  switch(e){
   case "breathe":return new float[]{1,(float)(.7+.3*Math.cos(s*Math.PI*2/3)),0};
   case "blink":return new float[]{1,s%1<.5?1:.25f,0};
   case "spin":return new float[]{1,1,(float)(s*60%360)};
   case "beat":{
    double beat=60.0/(heart>0?heart:72),q=s%beat/beat;
    return new float[]{(float)(1+.16*Math.exp(-Math.pow((q-.12)/.07,2))+.09*Math.exp(-Math.pow((q-.34)/.07,2))),1,0};
   }
   default:return new float[]{1,1,0};
  }
 }
 private void ring(Canvas c,JSONObject l){
  float in=(float)l.optDouble("inset",10),r=(float)l.optDouble("radius",58),W=372,H=430;
  int n=l.optInt("count",60),major=Math.max(1,l.optInt("majorEvery",5));
  int off=face.color(l.optString("color"),0xff3a3a3c),on=face.color(l.optString("activeColor"),off);
  Integer now=l.isNull("bind")?null:number(l.optString("bind"));
  double q=Math.PI*r/2,a=(W-2*in)/2-r,b=H-2*in-2*r,w=W-2*in-2*r;
  double[] len={a,q,b,q,w,q,b,q,a};
  double total=0;for(double x:len)total+=x;
  double x1=W-in,y1=H-in;
  double[][] at={{W/2,in,1,0},{x1-r,in+r,-90,0},{x1,in+r,0,1},{x1-r,y1-r,0,0},{x1-r,y1,-1,0},{in+r,y1-r,90,0},{in,y1-r,0,-1},{in+r,in+r,180,0},{in+r,in,1,0}};
  p.setStyle(Paint.Style.STROKE);p.setStrokeCap(Paint.Cap.BUTT);p.setStrokeWidth((float)l.optDouble("thickness",4));
  int alpha=p.getAlpha();
  for(int i=0;i<n;i++){
   double d=total*i/n;int k=0;while(k<8&&d>len[k]){d-=len[k];k++;}
   double x,y,nx,ny;double[] s=at[k];
   if(k%2==0){x=s[0]+s[2]*d;y=s[1]+s[3]*d;nx=-s[3];ny=s[2];}
   else{double t=Math.toRadians(s[2]+90*d/len[k]);x=s[0]+r*Math.cos(t);y=s[1]+r*Math.sin(t);nx=-Math.cos(t);ny=-Math.sin(t);}
   double L=i%major==0?l.optDouble("majorLength",20):l.optDouble("length",12);
   p.setColor(now!=null&&i<=now*n/60.0?on:off);p.setAlpha(alpha);
   c.drawLine((float)x,(float)y,(float)(x+nx*L),(float)(y+ny*L),p);
  }
 }
 private void hand(Canvas c,float x,float y,double deg,float len,float tail,float w,int color){
  c.save();c.rotate((float)deg,x,y);p.setStyle(Paint.Style.FILL);int a=p.getAlpha();p.setColor(color);p.setAlpha(a);
  c.drawRoundRect(x-w/2,y-len,x+w/2,y+tail,w/2,w/2,p);c.restore();
 }
 private void hands(Canvas c,JSONObject l){
  float x=(float)l.optDouble("x",186),y=(float)l.optDouble("y",215),r=(float)l.optDouble("size",160);
  int main=face.color(l.optString("color"),-1),sec=face.color(l.optString("secondColor"),main);
  int h=cal.get(Calendar.HOUR),m=cal.get(Calendar.MINUTE),s=cal.get(Calendar.SECOND);
  hand(c,x,y,h*30+m*.5,r*.56f,r*.1f,r*.085f,main);
  hand(c,x,y,m*6+s*.1,r*.86f,r*.1f,r*.06f,main);
  if(l.optBoolean("showSecond",true)&&!ambient)hand(c,x,y,s*6,r*.95f,r*.2f,r*.02f,sec);
  p.setStyle(Paint.Style.FILL);p.setColor(sec);c.drawCircle(x,y,r*.05f,p);
 }
 private void icon(Canvas c,JSONObject l){
  float x=(float)l.optDouble("x"),y=(float)l.optDouble("y"),k=(float)l.optDouble("size",40)/100;
  int a=p.getAlpha();p.setStyle(Paint.Style.FILL);p.setColor(face.color(l.optString("color"),-1));p.setAlpha(a);
  Path q=new Path();
  switch(l.optString("icon","heart")){
   case "bolt":q.moveTo(10,-50);q.lineTo(-30,8);q.lineTo(-4,8);q.lineTo(-10,50);q.lineTo(30,-10);q.lineTo(4,-10);q.close();break;
   case "dot":q.addCircle(0,0,40,Path.Direction.CW);break;
   case "star":for(int i=0;i<10;i++){double t=Math.toRadians(-90+36*i);float r=i%2==0?48:20;if(i==0)q.moveTo((float)(r*Math.cos(t)),(float)(r*Math.sin(t)));else q.lineTo((float)(r*Math.cos(t)),(float)(r*Math.sin(t)));}q.close();break;
   default:q.moveTo(0,42);q.cubicTo(-70,-6,-48,-46,-22,-40);q.cubicTo(-8,-38,0,-26,0,-20);q.cubicTo(0,-26,8,-38,22,-40);q.cubicTo(48,-46,70,-6,0,42);q.close();
  }
  c.save();c.translate(x,y);c.scale(k,k);c.drawPath(q,p);c.restore();
 }
 private void arc(Canvas c,JSONObject l){
  float x=(float)l.optDouble("x"),y=(float)l.optDouble("y"),r=(float)l.optDouble("size",60),w=(float)l.optDouble("thickness",10);
  Integer v=l.isNull("bind")?null:number(l.optString("bind"));
  float f=v==null?0:(float)Math.max(0,Math.min(1,v/l.optDouble("max",100)));
  int a=p.getAlpha();RectF box=new RectF(x-r,y-r,x+r,y+r);
  p.setStyle(Paint.Style.STROKE);p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeWidth(w);
  p.setColor(face.color(l.optString("color"),0xff3a3a3c));p.setAlpha(a);c.drawArc(box,0,360,false,p);
  if(f>0){p.setColor(face.color(l.optString("activeColor"),-1));p.setAlpha(a);c.drawArc(box,-90,360*f,false,p);}
 }
 protected void onDraw(Canvas c){
  long now=System.currentTimeMillis();cal.setTimeZone(TimeZone.getDefault());cal.setTimeInMillis(now);
  c.save();c.scale(getWidth()/372f,getHeight()/430f);
  JSONObject bg=face.background();
  if(ambient)c.drawColor(Color.BLACK);
  else{
   if(!videoBehind)c.drawColor(face.color(bg.optString("color","$bg"),Color.BLACK));
   Bitmap b="image".equals(bg.optString("type"))?face.image(bg.optString("file")):null;
   p.setAlpha(255);
   if(b!=null)c.drawBitmap(b,null,new RectF(0,0,372,430),p);
   int dim=(int)Math.round(bg.optDouble("dim",0)*255);
   if(dim>0&&(b!=null||videoBehind))c.drawColor(Color.argb(dim,0,0,0));
  }
  for(int i=0;i<face.layers.length();i++){
   JSONObject l=face.layers.optJSONObject(i);if(l==null||l.optBoolean("hidden"))continue;
   String t=l.optString("type");
   if(ambient&&!(t.equals("hands")||t.equals("text")&&l.optString("bind").equals("time.now")))continue;
   float[] e=effect(l,now),o=center(l);
   c.save();c.scale(e[0],e[0],o[0],o[1]);c.rotate(e[2],o[0],o[1]);
   p.setAlpha(Math.round(255*(ambient?.6f:e[1])));
   switch(t){
    case "text":
     text(c,value(l),l,(float)l.optDouble("y"),(float)l.optDouble("size",30),face.color(l.optString("color"),-1));
     if(!l.optString("caption").isEmpty()&&!ambient)text(c,l.optString("caption"),l,(float)l.optDouble("y")+32,20,face.color("$muted",0xff9a9aa0));
     break;
    case "tickRing":ring(c,l);break;
    case "hands":hands(c,l);break;
    case "icon":icon(c,l);break;
    case "arc":arc(c,l);break;
    case "image":{
     Bitmap b=face.image(l.optString("file"));float x=(float)l.optDouble("x"),y=(float)l.optDouble("y");
     if(b!=null)c.drawBitmap(b,null,new RectF(x,y,x+(float)l.optDouble("w"),y+(float)l.optDouble("h")),p);
    }
   }
   c.restore();
  }
  p.setAlpha(255);c.restore();
 }
 /** Coordinates are in view pixels. Topmost tap area wins. */
 boolean tap(float vx,float vy){
  float x=vx*372/getWidth(),y=vy*430/getHeight();
  for(int i=face.layers.length()-1;i>=0;i--){
   JSONObject l=face.layers.optJSONObject(i);JSONObject t=l==null||l.optBoolean("hidden")?null:l.optJSONObject("tap");
   JSONArray a=t==null?null:t.optJSONArray("area");
   if(a==null||a.length()!=4)continue;
   if(x>=a.optDouble(0)&&y>=a.optDouble(1)&&x<a.optDouble(0)+a.optDouble(2)&&y<a.optDouble(1)+a.optDouble(3))return open(t.optString("open"));
  }
  return false;
 }
 private boolean open(String what){
  String b="com.heytap.wearable.",pkg,cls;
  switch(what){
   case "dailyActivity":pkg=b+"daily";cls=pkg+".DailyMainActivity";break;
   case "heartRate":pkg=b+"heartrate";cls=b+"heart.view.HeartRateMainActivity";break;
   case "weather":pkg=b+"weather";cls=pkg+".ui.home.AttendCityActivity";break;
   default:return false;
  }
  try{getContext().startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
   .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED).setClassName(pkg,cls));return true;}
  catch(RuntimeException e){android.util.Log.w("Studio","open "+what);return false;}
 }
}
