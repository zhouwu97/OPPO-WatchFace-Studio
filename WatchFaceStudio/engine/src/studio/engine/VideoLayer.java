package studio.engine;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.SurfaceTexture;
import android.media.MediaPlayer;
import android.view.*;
/** Muted background clip. Holds a decoder only while the face is visible. */
final class VideoLayer extends TextureView implements TextureView.SurfaceTextureListener {
 private final String file;private final boolean loop;
 private MediaPlayer player;private boolean active;
 VideoLayer(Context c,String f,boolean l){super(c);file=f;loop=l;setSurfaceTextureListener(this);}
 void setActive(boolean on){
  if(on==active)return;active=on;
  if(on)start();else release();
 }
 private void start(){
  if(player!=null||!active||!isAvailable())return;
  final MediaPlayer m=new MediaPlayer();player=m;
  try(AssetFileDescriptor d=getContext().getAssets().openFd(FaceData.ROOT+file)){
   m.setDataSource(d.getFileDescriptor(),d.getStartOffset(),d.getLength());
   Surface s=new Surface(getSurfaceTexture());m.setSurface(s);s.release();
   m.setVolume(0,0);m.setLooping(loop);
   m.setOnPreparedListener(x->{if(active&&player==x)x.start();});
   m.setOnErrorListener((x,what,extra)->{android.util.Log.w("Studio","video "+what+"/"+extra);release();return true;});
   m.prepareAsync();
  }catch(java.io.IOException|RuntimeException e){android.util.Log.w("Studio","video "+e);release();}
 }
 private void release(){MediaPlayer m=player;player=null;if(m!=null)m.release();}
 public void onSurfaceTextureAvailable(SurfaceTexture s,int w,int h){start();}
 public void onSurfaceTextureSizeChanged(SurfaceTexture s,int w,int h){}
 public boolean onSurfaceTextureDestroyed(SurfaceTexture s){release();return true;}
 public void onSurfaceTextureUpdated(SurfaceTexture s){}
}
