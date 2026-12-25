import com.android.tools.smali.dexlib2.*;
import com.android.tools.smali.dexlib2.iface.*;
import com.android.tools.smali.dexlib2.immutable.*;
import java.util.*;
class LocalSdk {
 public static void main(String[] args)throws Exception{
  Opcodes op=Opcodes.forApi(27);
  DexFile input=DexFileFactory.loadDexFile(args[0],op);
  List<ClassDef> out=new ArrayList<>();
  for(ClassDef c:input.getClasses()){
   String n=c.getType();
   if(n.startsWith("Lcom/heytap/wearable/watchface/")||n.startsWith("Lcom/heytap/wearable/support/watchface/impl/"))continue;
   if(n.startsWith("Lcom/android/tools/r8/")||n.startsWith("Lcom/oppo/statistics/")||n.startsWith("Lcom/heytap/wearable/support/")||n.startsWith("Landroidx/")||n.startsWith("Lcom/google/")||n.startsWith("Landroid/support/")||n.startsWith("Lorg/")||n.startsWith("Lkotlin/"))out.add(c);
  }
  System.out.println(out.size()+" / "+input.getClasses().size());
  DexFileFactory.writeDexFile(args[1],new ImmutableDexFile(op,out));
 }
}

