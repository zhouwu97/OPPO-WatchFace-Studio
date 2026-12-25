package studio.engine;
import android.graphics.Path;
import java.util.*;
import java.util.regex.*;
/** The same outlines as frontend/src/shapes.ts, and a reader for their M, L, C, Z paths. */
final class Shapes {
 static final Map<String,String[]> HANDS=new HashMap<>();
 static final Map<String,String> ICONS=new HashMap<>();
 private static final Map<String,Path> PATHS=new HashMap<>();
 private static final Pattern TOKEN=Pattern.compile("[MLCZ]|-?[0-9.]+");
 static{
  HANDS.put("bar",new String[]{"r -4.25 -56 8.5 66 4.25 m","r -3 -86 6 96 3 n","r -1 -95 2 115 1 s","c 5 s"});
  HANDS.put("lume",new String[]{"r -5.5 -52 11 58 5 m;r -2.75 -48 5.5 35 2.5 i","r -4.75 -84 9.5 90 4.5 n;r -2 -80 4 57 2 i","r -0.9 -82 1.8 106 0.9 s","c 6 m"});
  HANDS.put("pilot",new String[]{"p M0 -62L8 -49L4.3 2L-4.3 2L-8 -49Z m","p M0 -98L6.2 -84L3 4L-3 4L-6.2 -84Z n","r -1 -95 2 121 1 s","c 6 s;c 2.2 k"});
  HANDS.put("leaf",new String[]{"p M0 -55C8 -34 7 -16 1.9 0L1.9 18L-1.9 18L-1.9 0C-7 -16 -8 -34 0 -55Z m","p M0 -85C6.2 -53 5.6 -25 1.9 0L1.9 18L-1.9 18L-1.9 0C-5.6 -25 -6.2 -53 0 -85Z n","r -0.6 -90 1.2 112 0.6 s","c 4.6 m"});
  HANDS.put("block",new String[]{"r -8.5 -62 17 70 0 m","r -4 -90 8 100 0 n","r -1 -92 2 110 0 s","c 15.5 m;c 5.4 s"});
  HANDS.put("slim",new String[]{"r -1.8 -55 3.6 69 1.8 m","r -1.3 -88 2.6 102 1.3 n","r -0.6 -94 1.2 116 0.6 s","c 3.4 s"});
  ICONS.put("heart","M0 42C-70 -6 -48 -46 -22 -40C-8 -38 0 -26 0 -20C0 -26 8 -38 22 -40C48 -46 70 -6 0 42Z");
  ICONS.put("bolt","M10 -50L-30 8L-4 8L-10 50L30 -10L4 -10Z");
  ICONS.put("star","M0 -48L11.76 -16.18L45.65 -14.83L19.02 6.18L28.21 38.83L0 20L-28.21 38.83L-19.02 6.18L-45.65 -14.83L-11.76 -16.18Z");
  ICONS.put("dot","M0 -40C22.09 -40 40 -22.09 40 0C40 22.09 22.09 40 0 40C-22.09 40 -40 22.09 -40 0C-40 -22.09 -22.09 -40 0 -40Z");
  ICONS.put("moon","M10 -46C-16 -46 -42 -26 -42 4C-42 32 -20 48 4 48C24 48 38 36 44 18C10 26 -14 -8 10 -46Z");
  ICONS.put("flame","M4 -50C10 -26 34 -16 34 14C34 36 18 48 0 48C-18 48 -34 36 -34 14C-34 0 -26 -8 -20 -20C-16 -10 -10 -6 -6 -6C-10 -22 -6 -38 4 -50Z");
 }
 static Path path(String d){
  Path p=PATHS.get(d);if(p!=null)return p;
  p=new Path();List<String> t=new ArrayList<>();Matcher m=TOKEN.matcher(d);while(m.find())t.add(m.group());
  char op=0;int i=0;
  try{
   while(i<t.size()){
    char c=t.get(i).charAt(0);
    if(c=='Z'){p.close();op=0;i++;continue;}
    if(c=='M'||c=='L'||c=='C'){op=c;i++;}
    int n=op=='C'?6:2;float[] v=new float[6];
    for(int k=0;k<n;k++)v[k]=Float.parseFloat(t.get(i++));
    if(op=='M'){p.moveTo(v[0],v[1]);op='L';}
    else if(op=='L')p.lineTo(v[0],v[1]);
    else if(op=='C')p.cubicTo(v[0],v[1],v[2],v[3],v[4],v[5]);
    else break;
   }
  }catch(NumberFormatException|IndexOutOfBoundsException e){android.util.Log.w("Studio","path "+d);}
  if(PATHS.size()>200)PATHS.clear();
  PATHS.put(d,p);return p;
 }
}
