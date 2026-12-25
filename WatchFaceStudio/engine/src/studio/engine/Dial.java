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
   case "time.minute":v=cal.get(Calendar.MINUTE);break;
   default:return null;
  }
  return v<0||v==0&&bind.equals("heart.last")?null:v;
 }
 /** How full a bound layer is, 0 to 1, or -1 when there is no reading. */
 private float level(JSONObject l){
  String b=l.isNull("bind")?"":l.optString("bind");double v;
  if(b.equals("time.hour"))v=cal.get(Calendar.HOUR)+cal.get(Calendar.MINUTE)/60.0;
  else{Integer n=number(b);if(n==null)return -1;v=n;}
  return (float)Math.max(0,Math.min(1,v/l.optDouble("max",100)));
 }
 private static String two(int n){return n<10?"0"+n:Integer.toString(n);}
 private static final String CN="零一二三四五六七八九";
 private static String chinese(int n){return n<10?CN.substring(n,n+1):(n<20?"":CN.substring(n/10,n/10+1))+"十"+(n%10>0?CN.substring(n%10,n%10+1):"");}
 private static String one(int n,boolean cn){return cn?chinese(n):Integer.toString(n);}
 private static String pad(int n,boolean cn){return cn?(n<10?"零":"")+chinese(n):two(n);}
 private String time(String f,boolean cn){
  int h=cal.get(Calendar.HOUR_OF_DAY),h12=h%12==0?12:h%12,min=cal.get(Calendar.MINUTE),mon=cal.get(Calendar.MONTH)+1,day=cal.get(Calendar.DAY_OF_MONTH);StringBuilder o=new StringBuilder();
  for(int i=0;i<f.length();){
   char c=f.charAt(i);int n=1;while(i+n<f.length()&&f.charAt(i+n)==c)n++;
   int w=cal.get(Calendar.DAY_OF_WEEK)-1;boolean big=n>1&&!cn;
   switch(c){
    case 'H':o.append(big?two(h):one(h,cn));break;
    case 'h':o.append(big?two(h12):one(h12,cn));break;
    case 'm':o.append(cn&&min==0?"整":pad(min,cn));break;
    case 's':o.append(pad(cal.get(Calendar.SECOND),cn));break;
    case 'M':o.append(big?two(mon):one(mon,cn));break;
    case 'd':o.append(big?two(day):one(day,cn));break;
    case 'E':o.append(n>3?"星期":n>1?"周":"").append(WEEK[w]);break;
    case 'a':o.append(h<12?"上午":"下午");break;
    default:for(int k=0;k<n;k++)o.append(c);
   }
   i+=n;
  }
  return cn?o.toString().replace("整分","整"):o.toString();
 }
 private String value(JSONObject l){
  String b=l.optString("bind");
  if(b.isEmpty()||l.isNull("bind"))return l.optString("text");
  if(b.equals("time.now"))return time(l.optString("format","HH:mm"),l.optBoolean("cn"));
  Integer v=number(b);
  if(v==null)return l.optString("empty","--");
  return l.optString("format","{value}").replace("{value:,}",String.format(Locale.US,"%,d",v)).replace("{value:k}",String.format(Locale.US,"%.1f",Math.round(v/100.0)/10.0)).replace("{value}",v.toString());
 }
 private static float num(JSONObject l,String k,double d){return (float)l.optDouble(k,d);}
 /** Sets a flat colour and keeps the layer's opacity. In always-on mode dark ink would vanish on black. */
 private void ink(int color,int alpha){
  if(ambient&&(Color.red(color)*3+Color.green(color)*6+Color.blue(color))/10<90)color=0xffd8d8d8;
  p.setShader(null);p.setColor(color);p.setAlpha(alpha*Color.alpha(color)/255);
 }
 private int color(JSONObject l,String k,int fallback){return face.color(l.optString(k),fallback);}
 /** The layer's gradient across a box, or its colour. */
 private void ink(JSONObject l,int alpha,float x,float y,float w,float h,int plain){
  ink(plain,alpha);JSONArray g=l.optJSONArray("gradient");
  if(g==null||g.length()<2||ambient)return;
  double t=Math.toRadians(l.optDouble("gradientAngle",0)),dx=Math.sin(t),dy=Math.cos(t),half=(Math.abs(w*dx)+Math.abs(h*dy))/2;
  int[] stops=new int[g.length()];for(int i=0;i<stops.length;i++)stops[i]=face.color(g.optString(i),-1);
  float cx=x+w/2,cy=y+h/2;p.setColor(Color.BLACK);p.setAlpha(alpha);
  p.setShader(new LinearGradient((float)(cx-dx*half),(float)(cy-dy*half),(float)(cx+dx*half),(float)(cy+dy*half),stops,null,Shader.TileMode.CLAMP));
 }
 private void text(Canvas c,JSONObject l,int alpha){
  String s=value(l),a=l.optString("align","center");float x=num(l,"x",0),y=num(l,"y",0),size=num(l,"size",30);int main=color(l,"color",-1);
  p.setStyle(Paint.Style.FILL);p.setTypeface(face.font(l.optString("font","label")));
  if(l.optBoolean("vertical")){
   int n=s.codePointCount(0,s.length());size=Math.min(size,num(l,"h",380)/Math.max(1,n)/1.05f);float pitch=size*1.05f;
   p.setTextAlign(Paint.Align.CENTER);p.setTextSize(size);ink(l,alpha,x-size/2,y,size,pitch*n,main);
   for(int i=0,k=0;i<n;i++){int e=s.offsetByCodePoints(k,1);c.drawText(s,k,e,x,y+pitch*i+size*.86f,p);k=e;}
   p.setShader(null);return;
  }
  p.setTextSize(size);p.setTextAlign(a.equals("left")?Paint.Align.LEFT:a.equals("right")?Paint.Align.RIGHT:Paint.Align.CENTER);
  float w=l.has("gradient")?p.measureText(s):0;
  ink(l,alpha,a.equals("left")?x:a.equals("right")?x-w:x-w/2,y-size*.72f,w,size*.72f,main);
  c.drawText(s,x,y,p);p.setShader(null);
  if(!l.optString("caption").isEmpty()&&!ambient){p.setTypeface(face.font("label"));p.setTextSize(20);ink(face.color("$muted",0xff9a9aa0),alpha);c.drawText(l.optString("caption"),x,y+30,p);}
 }
 /** Centre of a layer, used as the origin for effects. */
 private float[] center(JSONObject l){
  float x=(float)l.optDouble("x",186),y=(float)l.optDouble("y",215);
  switch(l.optString("type")){
   case "text":return l.optBoolean("vertical")?new float[]{x,y+num(l,"h",380)/2}:new float[]{x,y-num(l,"size",30)*.36f};
   case "image":case "shape":case "bar":return new float[]{x+(float)l.optDouble("w")/2,y+(float)l.optDouble("h")/2};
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
 /** Point on a rounded rectangle inside the screen edge, seen from the middle: {x, y, dx, dy}. */
 private static double[] edge(double deg,double inset,double r){
  double t=Math.toRadians(deg-90),dx=Math.cos(t),dy=Math.sin(t),w=186-inset,h=215-inset,lo=0,hi=400;
  for(int i=0;i<24;i++){
   double m=(lo+hi)/2,x=Math.abs(dx*m),y=Math.abs(dy*m);
   if(x<=w&&y<=h&&Math.hypot(Math.max(x-(w-r),0),Math.max(y-(h-r),0))<=r)lo=m;else hi=m;
  }
  return new double[]{186+dx*lo,215+dy*lo,dx,dy};
 }
 private static double[] spot(JSONObject l,double deg){
  if(l.optBoolean("screen"))return edge(deg,l.optDouble("inset",12),l.optDouble("radius",60));
  double t=Math.toRadians(deg-90),r=l.optDouble("size"),dx=Math.cos(t),dy=Math.sin(t);
  return new double[]{l.optDouble("x",186)+r*dx,l.optDouble("y",215)+r*dy,dx,dy};
 }
 private static double[] angles(JSONObject l,int n,boolean dial){
  double a=l.optDouble("from",0),b=l.optDouble("to",360);boolean full=b-a>=360;
  double[] o=new double[full||!dial?n:n+1];
  for(int i=0;i<o.length;i++)o[i]=a+(b-a)*i/(full||dial?n:Math.max(1,n-1));
  return o;
 }
 private void dial(Canvas c,JSONObject l,int alpha){
  int n=l.optInt("count",60),major=l.optInt("majorEvery",5),skip=l.optInt("skip",0),hot=l.optInt("hotFrom",Integer.MAX_VALUE);
  int main=color(l,"color",-1),on=color(l,"activeColor",main),big=color(l,"majorColor",main),warm=color(l,"hotColor",main);
  float f=level(l),wide=num(l,"thickness",4),thick=num(l,"majorThickness",wide),dot=num(l,"dot",0);
  double[] at=angles(l,n,true);p.setStrokeCap(Paint.Cap.BUTT);
  for(int i=0;i<at.length;i++){
   if(skip>0&&i%skip==0)continue;
   boolean m=major>0&&i%major==0;double[] s=spot(l,at[i]);double L=m?l.optDouble("majorLength",20):l.optDouble("length",12);
   ink(f>=0&&i<=f*n?on:i>=hot?warm:m?big:main,alpha);
   if(dot>0){p.setStyle(Paint.Style.FILL);c.drawCircle((float)s[0],(float)s[1],dot,p);continue;}
   p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(m?thick:wide);
   c.drawLine((float)s[0],(float)s[1],(float)(s[0]-s[2]*L),(float)(s[1]-s[3]*L),p);
  }
 }
 private void numerals(Canvas c,JSONObject l,int alpha){
  JSONArray t=l.optJSONArray("labels");if(t==null)return;
  float size=num(l,"textSize",28);int hot=l.optInt("hotFrom",Integer.MAX_VALUE),main=color(l,"color",-1),warm=color(l,"hotColor",main);
  p.setStyle(Paint.Style.FILL);p.setTextAlign(Paint.Align.CENTER);p.setTypeface(face.font(l.optString("font","label")));p.setTextSize(size);
  double[] at=angles(l,t.length(),false);
  for(int i=0;i<at.length;i++){
   if(t.optString(i).isEmpty())continue;
   double[] s=spot(l,at[i]);ink(i>=hot?warm:main,alpha);c.drawText(t.optString(i),(float)s[0],(float)s[1]+size*.36f,p);
  }
 }
 private void hands(Canvas c,JSONObject l,int alpha){
  float x=num(l,"x",186),y=num(l,"y",215),k=num(l,"size",160)/100;
  int main=color(l,"color",-1),back=face.color("$bg",Color.BLACK),minute=color(l,"minuteColor",main),insert=color(l,"insertColor",back),second=color(l,"secondColor",main);
  int h=cal.get(Calendar.HOUR),m=cal.get(Calendar.MINUTE),s=cal.get(Calendar.SECOND);
  float[] at={h*30+m*.5f,m*6+s*.1f,s*6,0};
  String[] spec=Shapes.HANDS.get(l.optString("style","bar"));if(spec==null)spec=Shapes.HANDS.get("bar");
  p.setStyle(Paint.Style.FILL);
  for(int i=0;i<4;i++){
   if(i==2&&(ambient||!l.optBoolean("showSecond",true)))continue;
   c.save();c.translate(x,y);c.rotate(at[i]);c.scale(k,k);
   for(String item:spec[i].split(";")){
    String[] v=item.split(" ");char q=v[v.length-1].charAt(0);
    if(q=='k'){p.setShader(null);p.setColor(ambient?Color.BLACK:back);p.setAlpha(alpha);}
    else if(q=='i'&&ambient){p.setShader(null);p.setColor(Color.BLACK);p.setAlpha(255);}
    else ink(q=='n'?minute:q=='i'?insert:q=='s'?second:main,alpha);
    if(v[0].equals("p"))c.drawPath(Shapes.path(item.substring(2,item.length()-2)),p);
    else if(v[0].equals("c"))c.drawCircle(0,0,Float.parseFloat(v[1]),p);
    else{float a=Float.parseFloat(v[1]),b=Float.parseFloat(v[2]),r=Float.parseFloat(v[5]);c.drawRoundRect(a,b,a+Float.parseFloat(v[3]),b+Float.parseFloat(v[4]),r,r,p);}
   }
   c.restore();
  }
 }
 private void pointer(Canvas c,JSONObject l,int alpha){
  float f=level(l);if(f<0)return;
  double from=l.optDouble("from",0),t=Math.toRadians(from+(l.optDouble("to",360)-from)*f-90);
  float x=num(l,"x",186),y=num(l,"y",215),r=num(l,"size",150),in=num(l,"inner",0),dot=num(l,"dot",0),ax=(float)Math.cos(t),ay=(float)Math.sin(t);
  ink(color(l,"color",-1),alpha);
  if(dot>0){
   p.setStyle(Paint.Style.FILL);c.drawCircle(x+r*ax,y+r*ay,dot,p);
   if(l.optString("format").isEmpty())return;
   float z=num(l,"textSize",32);p.setTextAlign(Paint.Align.CENTER);p.setTypeface(face.font(l.optString("font","label")));p.setTextSize(z);
   p.setColor(color(l,"textColor",-1));p.setAlpha(alpha);c.drawText(time(l.optString("format"),false),x+r*ax,y+r*ay+z*.36f,p);return;
  }
  p.setStyle(Paint.Style.STROKE);p.setStrokeCap(l.optString("cap").equals("round")?Paint.Cap.ROUND:Paint.Cap.BUTT);p.setStrokeWidth(num(l,"thickness",6));
  c.drawLine(x+in*ax,y+in*ay,x+r*ax,y+r*ay,p);
 }
 private void icon(Canvas c,JSONObject l,int alpha){
  float k=num(l,"size",40)/100;String d=Shapes.ICONS.get(l.optString("icon","heart"));
  p.setStyle(Paint.Style.FILL);ink(color(l,"color",-1),alpha);
  c.save();c.translate(num(l,"x",0),num(l,"y",0));c.scale(k,k);c.drawPath(Shapes.path(d==null?Shapes.ICONS.get("heart"):d),p);c.restore();
 }
 private void arc(Canvas c,JSONObject l,int alpha){
  float x=num(l,"x",0),y=num(l,"y",0),r=num(l,"size",60),from=num(l,"from",0),sweep=num(l,"to",360)-from;
  boolean bound=!l.isNull("bind")&&!l.optString("bind").isEmpty();float f=bound?Math.max(0,level(l)):0;
  RectF box=new RectF(x-r,y-r,x+r,y+r);
  p.setStyle(Paint.Style.STROKE);p.setStrokeCap(l.optString("cap").equals("butt")?Paint.Cap.BUTT:Paint.Cap.ROUND);p.setStrokeWidth(num(l,"thickness",10));
  if(!l.optString("color").equals("none")){
   int off=color(l,"color",0xff3a3a3c);
   if(bound)ink(off,alpha);else ink(l,alpha,x-r,y-r,2*r,2*r,off);
   c.drawArc(box,from-90,sweep,false,p);
  }
  if(f>0){ink(l,alpha,x-r,y-r,2*r,2*r,color(l,"activeColor",-1));c.drawArc(box,from-90,sweep*f,false,p);}
  p.setShader(null);
 }
 private void bar(Canvas c,JSONObject l,int alpha){
  int n=Math.max(1,l.optInt("count",1)),off=color(l,"color",0xff3a3a3c),on=color(l,"activeColor",-1);
  float f=Math.max(0,level(l)),x=num(l,"x",0),y=num(l,"y",0),w=num(l,"w",80),h=num(l,"h",20),gap=num(l,"gap",4),one=(w-gap*(n-1))/n,r=Math.min(num(l,"radius",4),Math.min(one/2,h/2));
  p.setStyle(Paint.Style.FILL);
  for(int i=0;i<n;i++){float a=x+i*(one+gap);ink(n>1&&i<Math.round(f*n)?on:off,alpha);c.drawRoundRect(a,y,a+one,y+h,r,r,p);}
  if(n==1&&f>0){ink(on,alpha);c.drawRoundRect(x,y,x+Math.max(2*r,w*f),y+h,r,r,p);}
 }
 private void shape(Canvas c,JSONObject l,int alpha){
  String kind=l.optString("shape","rect");boolean path=kind.equals("path");
  float w=num(l,"w",80),h=num(l,"h",80),vw=path?num(l,"vw",w):w,vh=path?num(l,"vh",h):h,s=num(l,"stroke",0),r=Math.min(num(l,"radius",0),Math.min(w/2,h/2));
  p.setStyle(s>0?Paint.Style.STROKE:Paint.Style.FILL);p.setStrokeWidth(s);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeCap(Paint.Cap.ROUND);
  ink(l,alpha,0,0,vw,vh,color(l,"color",-1));
  c.save();c.translate(num(l,"x",0),num(l,"y",0));c.scale(w/vw,h/vh);
  if(path)c.drawPath(Shapes.path(l.optString("d")),p);
  else if(kind.equals("ellipse"))c.drawOval(0,0,w,h,p);
  else c.drawRoundRect(0,0,w,h,r,r,p);
  c.restore();p.setShader(null);p.setStrokeJoin(Paint.Join.MITER);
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
   String bind=l.isNull("bind")?"":l.optString("bind");
   if(ambient&&!(t.equals("hands")||t.equals("text")&&bind.equals("time.now")||t.equals("pointer")&&(bind.equals("time.hour")||bind.equals("time.minute"))))continue;
   float[] e=effect(l,now),o=center(l);
   c.save();c.scale(e[0],e[0],o[0],o[1]);c.rotate(e[2],o[0],o[1]);
   if(l.has("rotate"))c.rotate(num(l,"rotate",0),o[0],o[1]);
   int alpha=Math.round(255*(ambient?.6f:e[1]*num(l,"opacity",1)));p.setShader(null);p.setAlpha(alpha);
   switch(t){
    case "text":text(c,l,alpha);break;
    case "tickRing":ring(c,l);break;
    case "dial":dial(c,l,alpha);break;
    case "numerals":numerals(c,l,alpha);break;
    case "hands":hands(c,l,alpha);break;
    case "pointer":pointer(c,l,alpha);break;
    case "icon":icon(c,l,alpha);break;
    case "arc":arc(c,l,alpha);break;
    case "bar":bar(c,l,alpha);break;
    case "shape":shape(c,l,alpha);break;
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
