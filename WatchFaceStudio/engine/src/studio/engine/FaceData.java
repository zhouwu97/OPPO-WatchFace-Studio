package studio.engine;
import android.content.Context;
import android.graphics.*;
import java.io.*;
import java.util.*;
import org.json.*;
/** One design: face.json plus its files, read from the APK's assets/face folder. */
final class FaceData {
 static final String ROOT="face/";
 final JSONObject json; final JSONArray layers; final JSONObject theme;
 private final Context ctx;
 private final Map<String,Typeface> fonts=new HashMap<>();
 private final Map<String,Bitmap> images=new HashMap<>();
 FaceData(Context c)throws IOException,JSONException{
  ctx=c;
  try(InputStream in=c.getAssets().open(ROOT+"face.json")){
   ByteArrayOutputStream o=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
   while((n=in.read(b))>0)o.write(b,0,n);
   json=new JSONObject(o.toString("UTF-8"));
  }
  JSONArray all=json.getJSONArray("layers");layers=new JSONArray();theme=json.getJSONObject("theme");
  for(int i=0;i<all.length();i++){  // Some layers are only for low-power mode.
   JSONObject l=all.optJSONObject(i),low=l==null?null:l.optJSONObject("low");
   if(l!=null&&!l.optBoolean("hidden")&&!(low!=null&&low.optString("mode").equals("only")))layers.put(l);
  }
 }
 int color(String v,int fallback){
  if(v==null||v.isEmpty())return fallback;
  try{return Color.parseColor(v.charAt(0)=='$'?theme.getString(v.substring(1)):v);}
  catch(JSONException|IllegalArgumentException e){return fallback;}
 }
 Typeface font(String key){
  if(fonts.containsKey(key))return fonts.get(key);
  Typeface t=Typeface.DEFAULT;
  try{t=Typeface.createFromAsset(ctx.getAssets(),ROOT+json.getJSONObject("fonts").getString(key));}
  catch(JSONException|RuntimeException e){android.util.Log.w("Studio","font "+key);}
  fonts.put(key,t);return t;
 }
 Bitmap image(String file){
  if(file==null||file.isEmpty())return null;
  if(images.containsKey(file))return images.get(file);
  Bitmap b=null;
  try(InputStream in=ctx.getAssets().open(ROOT+file)){b=BitmapFactory.decodeStream(in);}
  catch(IOException e){android.util.Log.w("Studio","image "+file);}
  images.put(file,b);return b;
 }
 JSONObject background(){JSONObject b=json.optJSONObject("background");return b==null?new JSONObject():b;}
 boolean hasVideo(){return "video".equals(background().optString("type"));}
}
