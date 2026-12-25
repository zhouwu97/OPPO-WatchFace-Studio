// Compile-time shape only. The real class comes from the watch runtime and is never replaced.
package com.heytap.wearable.support.watchface.base;
public abstract class WatchFaceService extends android.app.Service {
 public android.os.IBinder onBind(android.content.Intent i){return null;}
 public abstract WatchFaceLayout createWatchFaceView(android.content.Context c,int mode);
}
