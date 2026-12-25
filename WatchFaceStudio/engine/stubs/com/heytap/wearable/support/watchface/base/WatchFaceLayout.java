// Compile-time shape only. The real class comes from the watch runtime and is never replaced.
package com.heytap.wearable.support.watchface.base;
public abstract class WatchFaceLayout extends android.widget.FrameLayout {
 public WatchFaceLayout(android.content.Context c,int mode){super(c);}
 public void notifyFirstFrameFinished(){}
 public void setPresentWatchFace(){}
 public void onComplicationDataUpdate(int id,android.os.Parcelable data){}
 public void onStart(){}
 public void onStop(){}
 public void activateComplications(int[] ids){}
 public void deactivateComplications(int[] ids){}
 public void setDefaultComplicationProvider(int slot,int id,int mode){}
}
