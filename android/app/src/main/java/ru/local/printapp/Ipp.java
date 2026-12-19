package ru.local.printapp;

import java.io.*;
import java.net.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONObject;

// IPP 2.0 over HTTP. Never fetch printer status or capabilities.
final class Ipp {
    interface Listener {void update(String message,boolean finished);}
    private final Listener listener;
    private final String endpoint;
    private final JSONObject config;
    private final AtomicInteger sequence=new AtomicInteger();
    private volatile int id;
    private volatile boolean cancelled;
    private volatile HttpURLConnection transfer;
    private boolean finished;
    Ipp(String url,JSONObject cfg,Listener callback){endpoint=url;config=cfg;listener=callback;}
    private synchronized void report(String msg,boolean end){if(!finished){finished=end;listener.update(msg,end);}}
    private static byte[] utf(String s){return s.getBytes(StandardCharsets.UTF_8);}
    private static void attr(DataOutputStream out,int type,String key,byte[] value)throws IOException{
        byte[] name=utf(key);out.writeByte(type);out.writeShort(name.length);out.write(name);out.writeShort(value.length);out.write(value);
    }
    private static void attr(DataOutputStream out,int type,String key,String value)throws IOException{attr(out,type,key,utf(value));}
    private static void number(DataOutputStream out,int type,String key,int value)throws IOException{attr(out,type,key,ByteBuffer.allocate(4).putInt(value).array());}
    private static String map(String value,String...pairs){for(int i=0;i<pairs.length;i+=2)if(pairs[i].equals(value))return pairs[i+1];return "";}
    private void template(DataOutputStream out)throws IOException{
        out.writeByte(2);
        String sides=map(config.optString("sides"),"По длинному краю","two-sided-long-edge","По короткому краю","two-sided-short-edge");
        attr(out,0x44,"sides",sides.isEmpty()?"one-sided":sides);
        String quality=config.optString("quality");
        number(out,0x23,"print-quality",quality.equals("Черновик")?3:quality.equals("Высокое")?5:4);
        attr(out,0x44,"print-color-mode",config.optString("color").equals("Цветная")?"color":"monochrome");
        attr(out,0x44,"print-scaling","none");
        String media=map(config.optString("type"),"Обычная","stationery","Картон","cardstock","Конверт","envelope","Глянцевая","photographic-glossy","Матовая","photographic-matte","Фотобумага","photographic");
        String tray=map(config.optString("tray"),"Основной лоток","main","Ручная подача","manual");
        attr(out,0x34,"media-col","");
        attr(out,0x4a,"","media-size");attr(out,0x34,"","");
        int w=config.optInt("w"),h=config.optInt("h");
        attr(out,0x4a,"","x-dimension");number(out,0x21,"",Math.min(w,h)*100);
        attr(out,0x4a,"","y-dimension");number(out,0x21,"",Math.max(w,h)*100);
        attr(out,0x37,"","");
        if(!tray.isEmpty()){attr(out,0x4a,"","media-source");attr(out,0x44,"",tray);}
        if(!media.isEmpty()){attr(out,0x4a,"","media-type");attr(out,0x44,"",media);}
        attr(out,0x37,"","");
    }
    private int request(int op,byte[] pdf)throws IOException{
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();DataOutputStream out=new DataOutputStream(bytes);
        int seq=sequence.incrementAndGet();
        out.writeShort(0x0200);out.writeShort(op);out.writeInt(seq);out.writeByte(1);
        attr(out,0x47,"attributes-charset","utf-8");attr(out,0x48,"attributes-natural-language","ru");
        attr(out,0x45,"printer-uri","ipp:"+endpoint.substring(5));
        if(id>0)number(out,0x21,"job-id",id);
        attr(out,0x42,"requesting-user-name","Android");
        if(op==5){attr(out,0x42,"job-name","Android PDF");template(out);}
        if(op==6){attr(out,0x49,"document-format","application/pdf");attr(out,0x22,"last-document",new byte[]{1});}
        if(op==9)attr(out,0x44,"requested-attributes","job-state");
        out.writeByte(3);
        HttpURLConnection connection=(HttpURLConnection)new URL(endpoint).openConnection(Proxy.NO_PROXY);
        connection.setConnectTimeout(7000);connection.setReadTimeout(15000);connection.setInstanceFollowRedirects(false);
        connection.setDoOutput(true);connection.setRequestMethod("POST");connection.setRequestProperty("Content-Type","application/ipp");
        connection.setFixedLengthStreamingMode(bytes.size()+(pdf==null?0:pdf.length));
        try{
            if(op==6)transfer=connection;
            if(cancelled&&op!=8)throw new InterruptedIOException();
            try(OutputStream stream=connection.getOutputStream()){
                bytes.writeTo(stream);
                if(pdf!=null)for(int off=0;off<pdf.length;off+=65536){if(cancelled)throw new InterruptedIOException();stream.write(pdf,off,Math.min(65536,pdf.length-off));}
            }
            try(DataInputStream in=new DataInputStream(new BufferedInputStream(connection.getInputStream()))){
                in.readUnsignedShort();int status=in.readUnsignedShort();if(in.readInt()!=seq||status>255)throw new IOException("IPP "+status);
                if(op==8||op==6)return 0;
                for(int i=0;i<1024;i++){
                    int tag=in.readUnsignedByte();if(tag==3)break;if(tag<16)continue;
                    byte[] name=new byte[in.readUnsignedShort()];in.readFully(name);
                    byte[] value=new byte[in.readUnsignedShort()];in.readFully(value);
                    if(value.length==4&&new String(name,StandardCharsets.UTF_8).equals(op==5?"job-id":"job-state"))return ByteBuffer.wrap(value).getInt();
                }
                throw new IOException("Missing job attribute");
            }
        }finally{connection.disconnect();if(op==6)transfer=null;}
    }
    void print(byte[] data){
        report("Создание задания…",false);
        try{id=request(5,null);if(id<=0)throw new IOException();}
        catch(IOException e){report(cancelled?"Отправка остановлена":"Не удалось создать задание IPP. Проверьте подключение и поддержку Create-Job.",true);return;}
        if(cancelled){cancelJob();return;}
        report("Отправка по Wi-Fi…",false);
        try{request(6,data);}catch(IOException e){if(!cancelled)report("Передача не подтверждена. Остановите задание перед повторной отправкой.",false);return;}
        report("Документ передан. Ожидание завершения…",false);
        while(!cancelled){
            try{
                Thread.sleep(2000);if(cancelled)return;
                int state=request(9,null);
                if(state==9){report("Печать завершена",true);return;}
                if(state==7||state==8){report("Печать прервана",true);return;}
            }catch(Exception e){if(!cancelled)report("Принтер не сообщает о ходе печати. Можно остановить задание.",false);return;}
        }
    }
    private synchronized void cancelJob(){
        if(finished)return;
        try{request(8,null);report("Принтер принял запрос отмены",true);}
        catch(IOException e){report("Передача остановлена. Принтер не подтвердил отмену — проверьте очередь на устройстве.",true);}
    }
    void stop(){cancelled=true;new Thread(()->{HttpURLConnection active=transfer;if(active!=null)active.disconnect();if(id>0)cancelJob();}).start();}
}
