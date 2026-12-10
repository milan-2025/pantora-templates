/**
 * Browser code for face sorting, shared by the couple's dashboard and the guest page (needs BASE_JS from shared.ts).
 * Faces are found on this device with face-api (self-hosted in public/vendor/face-1.7.15, MIT licence).
 * Only a box and a face code (128 numbers) per face are sent; never a photo or a selfie.
 *
 * light = phones (guests): the small face detector (0.2 MB) and smaller images.
 * Otherwise (the couple or admin on a computer): the more accurate detector, which also finds small faces in group photos.
 */
export const FACE_JS = `
var FACE_BASE="/vendor/face-1.7.15/",faceP=null;
function faceLoad(light){var key=light?"l":"f";faceP=faceP||{};if(faceP[key])return faceP[key];
 if(!faceP.lib)faceP.lib=new Promise(function(res,rej){if(window.faceapi)return res();var s=document.createElement("script");s.src=FACE_BASE+"face-api.js";s.async=true;
   s.onload=function(){res()};s.onerror=function(){rej(new Error("Couldn't load the face finder. Check your connection and try again."))};document.head.appendChild(s)})
  .then(function(){var tf=faceapi.tf;return Promise.resolve(tf.setBackend("webgl")).catch(function(){return false}).then(function(ok){return ok?null:tf.setBackend("cpu")}).then(function(){return tf.ready()})})
  .then(function(){var u=FACE_BASE+"model";return Promise.all([faceapi.nets.faceLandmark68Net.loadFromUri(u),faceapi.nets.faceRecognitionNet.loadFromUri(u)])});
 var p=faceP.lib.then(function(){return(light?faceapi.nets.tinyFaceDetector:faceapi.nets.ssdMobilenetv1).loadFromUri(FACE_BASE+"model")});
 faceP[key]=p;p.catch(function(){faceP=null});return p}
function faceCanvas(src,max){var w=src.width||src.naturalWidth,h=src.height||src.naturalHeight,s=Math.min(1,max/Math.max(w,h)),c=document.createElement("canvas");
 c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));var x=c.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(src,0,0,c.width,c.height);return c}
function faceVec(d){var u=new Uint8Array(new Float32Array(d).buffer),s="";for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s)}
function faceR(x){return Math.round(Math.max(0,x)*1e4)/1e4}
/* Every face in a picture (ImageBitmap, image or canvas): [{b:[x,y,w,h] from 0 to 1, v:face code, s:score}]. */
function faceFind(src,light){return faceLoad(light).then(function(){var c=faceCanvas(src,light?960:1280);
 var opt=light?new faceapi.TinyFaceDetectorOptions({inputSize:608,scoreThreshold:.5}):new faceapi.SsdMobilenetv1Options({minConfidence:.55,maxResults:60});
 return faceapi.detectAllFaces(c,opt).withFaceLandmarks().withFaceDescriptors().then(function(rs){
  var min=Math.max(28,Math.min(c.width,c.height)*.025);
  return rs.filter(function(r){var b=r.detection.box;return b.width>=min&&b.height>=min}).slice(0,40).map(function(r){var b=r.detection.box;
   return{b:[faceR(b.x/c.width),faceR(b.y/c.height),faceR(b.width/c.width),faceR(b.height/c.height)],v:faceVec(r.descriptor),s:Math.round(r.detection.score*1e3)/1e3}})})})}
/* A file or blob (a photo being uploaded, or a selfie). One at a time, so a phone never holds many big pictures at once. */
var faceQ=Promise.resolve();
function faceFromBlob(blob,light){var r=faceQ.then(function(){return loadBitmap(blob).then(function(bmp){return faceFind(bmp,light).then(function(x){if(bmp.close)bmp.close();return x},function(e){if(bmp.close)bmp.close();throw e})})});
 faceQ=r.catch(function(){});return r}
/* A photo already in the gallery (needs GET in the bucket's CORS policy, like ZIP downloads). */
function faceFromUrl(url,light){return fetch(corsUrl(url)).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.blob()}).then(function(b){return faceFromBlob(b,light)})}
/* The biggest face (a selfie). */
function faceMain(list){return list.slice().sort(function(a,b){return b.b[2]*b.b[3]-a.b[2]*a.b[3]})[0]||null}
/* CSS that shows one face of a photo, zoomed into a square of size px. iw/ih: the photo's width and height. */
function faceCrop(url,b,iw,ih,size){var W=iw||1,H=ih||1,cx=(b[0]+b[2]/2)*W,cy=(b[1]+b[3]/2)*H,side=Math.max(b[2]*W,b[3]*H)*1.7,k=size/side;
 return "background-image:url("+JSON.stringify(url)+");background-size:"+(W*k).toFixed(1)+"px "+(H*k).toFixed(1)+"px;background-position:"+(-(cx-side/2)*k).toFixed(1)+"px "+(-(cy-side/2)*k).toFixed(1)+"px"}
`;
