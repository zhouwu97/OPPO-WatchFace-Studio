package local.ow2.tide;
import android.util.Log;
final class Health {
 static Object get(Object source,String method) throws ReflectiveOperationException{
  if(source==null)return null;
  return source.getClass().getMethod(method).invoke(source);
 }
 static void apply(Dial d,int id,Object data)throws ReflectiveOperationException{
  int type=data==null?-1:(Integer)get(data,"getType");
  Object payload=type==21?get(data,"getParcelData"):null;
  String format=payload==null?"empty":payload.getClass().getSimpleName();
  if(id==100){
   int[] values=(type==10||type==11)?(int[])get(data,"getDailyActivityCurrentValues"):null;
   d.steps="DailyActivityData".equals(format)?(Integer)get(payload,"getStepCounts"):
     (values!=null && values.length>1?values[1]:-1);
  }else if(id==101){
   Object last=type==12?get(get(data,"getHeartRateComplicationData"),"getLatestHRData"):null;
   if("MixHRData".equals(format))last=get(payload,"getLatestHRData");
   int bpm="HRHistogramData".equals(format)?(Integer)get(payload,"getLatestHR"):
     (last==null?-1:(Integer)get(last,"getValue"));
   if("TimeDependentData".equals(format)){
    float n=((Number)get(payload,"getValue")).floatValue();
    bpm=Math.round(n);
    long until=(Long)get(payload,"getEndTime");
    if(until>0 && until<System.currentTimeMillis())bpm=-1;
   }
   d.heart=bpm>0 && bpm<255?bpm:-1;
  }
  Log.i("TideData","slot="+id+" type="+type+" format="+format+" populated="+(id==100?d.steps>=0:d.heart>0));
 }
}
