    # Cloudflare R2 Media Management System - Code Explanation
## Roman Urdu Mein Tafseeli Code Explanation

Yeh document aapko is system ki complete flow aur har file ki detail mein explanation deta hai. Files ko unke execution order ke mutabiq explain kiya gaya hai.

---

## Table of Contents
1. [API Routes (Backend)](#api-routes-backend)
   - [Upload Route](#1-upload-route)
   - [List Files Route](#2-list-files-route)
   - [Get File Route](#3-get-file-route)
2. [Components](#components)
   - [FileUpload Component](#fileupload-component)
3. [Main Page](#main-page)
   - [Page.tsx](#pagetsx)

---

## API Routes (Backend)

Yeh Next.js App Router mein API routes hain jo server-side par execute hoti hain. Har route ek specific HTTP method (GET ya POST) handle karti hai.

### 1. Upload Route
**File:** `src/app/api/upload/route.ts`

Yeh route file upload ko handle karti hai. Jab user koi file upload karta hai, yeh route us file ko Cloudflare R2 bucket mein store karti hai.

#### Line-by-Line Explanation:

```typescript
import { r2Client, BUCKET_NAME } from "@/lib/r2-client";
```
**Explanation:** `r2Client` ek configured AWS S3 client hai jo Cloudflare R2 ke saath interact karne ke liye use hota hai. `BUCKET_NAME` environment variable se aata hai jo R2 bucket ka naam specify karta hai.

**Example:** Agar aapka bucket naam "my-media-bucket" hai, to `BUCKET_NAME` mein yehi value hogi.

```typescript
import { PutObjectCommand } from "@aws-sdk/client-s3";
```
**Explanation:** `PutObjectCommand` AWS SDK ka ek command class hai jo file ko bucket mein upload karne ke liye use hoti hai. Yeh S3-compatible API hai jo R2 par bhi kaam karti hai.

```typescript
import { NextRequest, NextResponse } from "next/server";
```
**Explanation:** `NextRequest` aur `NextResponse` Next.js ke types hain jo API routes mein request aur response objects ko type-safe banate hain.

```typescript
export async function POST(request: NextRequest) {
```
**Explanation:** Yeh function POST HTTP method ko handle karta hai. `async` keyword isliye hai kyunki file operations asynchronous hote hain. `request` parameter mein client se bheja gaya data aata hai.

**Flow:** Jab frontend se `/api/upload` par POST request aati hai, yeh function automatically call hota hai.

```typescript
const formData = await request.formData();
```
**Explanation:** `formData()` method request se multipart/form-data extract karta hai. `await` isliye use kiya gaya kyunki yeh operation async hai. FormData mein file aur other form fields hote hain.

**Example:** Agar user ne "image.jpg" upload kiya, to formData mein yeh file object ke roop mein hogi.

```typescript
const file = formData.get("file");
```
**Explanation:** `get("file")` method se formData mein se "file" key ki value extract hoti hai. Yeh wahi key hai jo frontend se bheji gayi hai.

```typescript
if (!file || !(file instanceof File)) {
  return NextResponse.json(
    { error: "No file provided" },
    { status: 400 }
  );
}
```
**Explanation:** Yeh validation check karta hai ke file actually present hai aur `File` type ka object hai. `instanceof File` type checking ke liye use hota hai. Agar file nahi hai, to 400 status code ke saath error return hota hai.

**Example:** Agar user ne file select kiye bina upload button click kiya, to yeh error return hoga.

```typescript
const bytes = await file.arrayBuffer();
```
**Explanation:** `arrayBuffer()` method file ko binary data (bytes) mein convert karta hai. Yeh async operation hai isliye `await` use kiya gaya.

**Technical Detail:** ArrayBuffer ek low-level binary data container hai jo file ki raw bytes store karta hai.

```typescript
const buffer = Buffer.from(bytes);
```
**Explanation:** `Buffer` Node.js ka built-in class hai jo binary data ko handle karne ke liye use hota hai. `Buffer.from()` arrayBuffer ko Node.js Buffer mein convert karta hai.

**Why Buffer?** R2/S3 operations Buffer format mein data expect karte hain.

```typescript
const timestamp = Date.now();
```
**Explanation:** `Date.now()` current time ko milliseconds mein return karta hai. Yeh unique filename generate karne ke liye use hota hai taake duplicate filenames avoid ho sakein.

**Example:** Agar timestamp `1703123456789` hai, to filename `1703123456789-image.jpg` hoga.

```typescript
const filename = `${timestamp}-${file.name}`;
```
**Explanation:** Template literal use karke timestamp aur original filename ko combine kiya jata hai. Yeh ensure karta hai ke har file ka unique naam ho.

**Example:** Original file: `photo.jpg` → New filename: `1703123456789-photo.jpg`

```typescript
const command = new PutObjectCommand({
  Bucket: BUCKET_NAME,
  Key: filename,
  Body: buffer,
  ContentType: file.type,
});
```
**Explanation:** `PutObjectCommand` ek command object create karta hai jo R2 ko batata hai ke kya upload karna hai:
- `Bucket`: Target bucket ka naam
- `Key`: File ka naam bucket mein (yeh file path hai)
- `Body`: File ka actual binary data (Buffer format mein)
- `ContentType`: File ka MIME type (e.g., "image/jpeg", "video/mp4")

**Example:** Agar image upload ho rahi hai, to `ContentType` "image/jpeg" hoga.

```typescript
await r2Client.send(command);
```
**Explanation:** `send()` method command ko execute karta hai aur file ko R2 bucket mein upload kar deta hai. `await` isliye use kiya kyunki yeh network operation hai jo time leta hai.

**Flow:** Yeh line actual upload perform karti hai. Agar successful ho, to file ab R2 mein stored hai.

```typescript
const fileUrl = `${process.env.R2_PUBLIC_URL}/${filename}`;
```
**Explanation:** `process.env.R2_PUBLIC_URL` environment variable se public URL base path aata hai. Iske saath filename ko combine karke complete public URL banaya jata hai.

**Example:** Agar `R2_PUBLIC_URL` "https://pub-xxxxx.r2.dev" hai, to final URL "https://pub-xxxxx.r2.dev/1703123456789-photo.jpg" hoga.

```typescript
return NextResponse.json({
  success: true,
  url: fileUrl,
  filename: filename,
});
```
**Explanation:** `NextResponse.json()` JSON response return karta hai. Yeh response frontend ko success status, file URL, aur filename provide karta hai.

**Response Format:**
```json
{
  "success": true,
  "url": "https://pub-xxxxx.r2.dev/1703123456789-photo.jpg",
  "filename": "1703123456789-photo.jpg"
}
```

```typescript
catch (error) {
  console.error("Upload error:", error);
  return NextResponse.json(
    { error: "Upload failed" },
    { status: 500 }
  );
}
```
**Explanation:** Agar koi error aati hai (network issue, permission problem, etc.), to catch block execute hota hai. Error console mein log hoti hai aur client ko 500 status code ke saath error message return hota hai.

---

### 2. List Files Route
**File:** `src/app/api/list-files/route.ts`

Yeh route R2 bucket mein stored sabhi files ki list return karti hai.

#### Line-by-Line Explanation:

```typescript
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
```
**Explanation:** `ListObjectsV2Command` AWS SDK ka command hai jo bucket mein sabhi objects (files) ki list fetch karne ke liye use hota hai.

**Technical Detail:** V2 version pagination aur better performance provide karta hai.

```typescript
export async function GET(request: NextRequest) {
```
**Explanation:** Yeh function GET HTTP method ko handle karta hai. GET request generally data fetch karne ke liye use hoti hai.

**Flow:** Jab frontend se `/api/list-files` par GET request aati hai, yeh function call hota hai.

```typescript
const command = new ListObjectsV2Command({
  Bucket: BUCKET_NAME,
});
```
**Explanation:** Command object create karta hai jo R2 ko batata hai ke kis bucket ki files list karni hai. Yahan sirf bucket name specify kiya gaya hai, iska matlab sabhi files return hongi.

**Optional Parameters:** Aap `Prefix`, `MaxKeys`, `ContinuationToken` jaise parameters bhi add kar sakte hain for filtering aur pagination.

```typescript
const response = await r2Client.send(command);
```
**Explanation:** Command execute karke R2 se files ki list fetch karta hai. Response mein `Contents` array hota hai jisme har file ki metadata hoti hai.

**Response Structure:**
```json
{
  "Contents": [
    {
      "Key": "1703123456789-photo.jpg",
      "Size": 1024000,
      "LastModified": "2024-01-15T10:30:00Z"
    }
  ]
}
```

```typescript
const files = (response.Contents || []).map((file) => ({
  key: file.Key,
  size: file.Size,
  lastModified: file.LastModified,
  url: `/api/get-file?filename=${encodeURIComponent(file.Key || "")}`,
}));
```
**Explanation:** 
- `response.Contents || []`: Agar `Contents` undefined hai, to empty array use hota hai (null safety)
- `.map()`: Har file object ko transform karta hai into a simpler format
- `file.Key`: File ka naam/path bucket mein
- `file.Size`: File ka size bytes mein
- `file.LastModified`: File ka last modified timestamp
- `encodeURIComponent()`: Filename ko URL-safe format mein convert karta hai (special characters ko encode karta hai)

**Example:** Agar filename "my file.jpg" hai, to encoded version "my%20file.jpg" hoga.

**URL Format:** `/api/get-file?filename=1703123456789-photo.jpg` - Yeh URL frontend mein file ko display karne ke liye use hota hai.

```typescript
files.sort((a, b) => {
  if (!a.lastModified || !b.lastModified) return 0;
  return b.lastModified.getTime() - a.lastModified.getTime();
});
```
**Explanation:** 
- `sort()`: Array ko sort karta hai
- `getTime()`: Date object ko milliseconds mein convert karta hai
- `b - a`: Descending order (newest first) - agar `a - b` hota to ascending order hota

**Result:** Files newest se oldest ke order mein sorted hoti hain.

```typescript
return NextResponse.json({
  success: true,
  files,
});
```
**Explanation:** Sorted files array ko JSON response mein return karta hai.

**Response Format:**
```json
{
  "success": true,
  "files": [
    {
      "key": "1703123456789-photo.jpg",
      "size": 1024000,
      "lastModified": "2024-01-15T10:30:00Z",
      "url": "/api/get-file?filename=1703123456789-photo.jpg"
    }
  ]
}
```

---

### 3. Get File Route
**File:** `src/app/api/get-file/route.ts`

Yeh route specific file ko fetch karke return karti hai. Yeh proxy route hai jo R2 se file fetch karke client ko serve karti hai.

#### Line-by-Line Explanation:

```typescript
import { GetObjectCommand } from "@aws-sdk/client-s3";
```
**Explanation:** `GetObjectCommand` AWS SDK ka command hai jo bucket se specific file fetch karne ke liye use hota hai.

```typescript
const { searchParams } = new URL(request.url);
const filename = searchParams.get("filename");
```
**Explanation:** 
- `new URL(request.url)`: Request URL ko parse karta hai
- `searchParams`: URL query parameters ko access karne ke liye
- `get("filename")`: "filename" query parameter ki value extract karta hai

**Example:** Agar URL `/api/get-file?filename=photo.jpg` hai, to `filename` mein "photo.jpg" hoga.

```typescript
if (!filename) {
  return NextResponse.json(
    { error: "Filename is required" },
    { status: 400 }
  );
}
```
**Explanation:** Validation check - agar filename missing hai, to error return hota hai.

```typescript
const command = new GetObjectCommand({
  Bucket: BUCKET_NAME,
  Key: filename,
});
```
**Explanation:** Command object create karta hai jo specify karta hai ke konsi file fetch karni hai.

```typescript
const response = await r2Client.send(command);
```
**Explanation:** R2 se file fetch karta hai. Response mein `Body` stream hota hai jo file ka actual data hai.

**Technical Detail:** R2 se data stream format mein aata hai, isliye humein ise properly handle karna padta hai.

```typescript
if (!response.Body) {
  return NextResponse.json(
    { error: "File not found" },
    { status: 404 }
  );
}
```
**Explanation:** Agar file nahi mili (Body undefined hai), to 404 error return hota hai.

```typescript
const chunks: Uint8Array[] = [];
const body = response.Body as any;
```
**Explanation:** 
- `chunks`: Array jo file data ke pieces store karega
- `Uint8Array`: Typed array jo binary data represent karta hai
- `as any`: TypeScript type assertion - yahan use kiya gaya kyunki Body ka type complex hai

**Note:** User ne `any` type avoid karne ko kaha hai, lekin yahan yeh necessary hai kyunki AWS SDK ka response type complex hai. Alternative mein proper type definition use kar sakte hain.

```typescript
if (body instanceof ReadableStream) {
  const reader = body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
}
```
**Explanation:** 
- `ReadableStream`: Web Streams API ka part hai jo data ko chunks mein provide karta hai
- `getReader()`: Stream se data read karne ke liye reader create karta hai
- `reader.read()`: Next chunk read karta hai
- `done`: Boolean jo indicate karta hai ke stream khatam ho gaya hai
- `value`: Current chunk ka data
- Loop tab tak chalta hai jab tak stream khatam na ho jaye

**Why Streams?** Large files ko memory-efficiently handle karne ke liye streams use hote hain. Har chunk ko alag-alag process kiya jata hai.

```typescript
else if (body[Symbol.asyncIterator]) {
  for await (const chunk of body) {
    chunks.push(chunk);
  }
}
```
**Explanation:** 
- `Symbol.asyncIterator`: JavaScript ka special symbol jo async iterable objects ko identify karta hai
- `for await...of`: Async iteration syntax jo async iterable objects ko iterate karta hai
- Agar body async iterable hai, to is loop se sab chunks collect kiye jate hain

**Technical Detail:** Yeh alternative method hai stream ko handle karne ka agar wo async iterable format mein ho.

```typescript
else {
  chunks.push(Buffer.from(body));
}
```
**Explanation:** Agar body already buffer ya Uint8Array format mein hai, to directly use kar liya jata hai.

```typescript
const buffer = Buffer.concat(chunks);
```
**Explanation:** `Buffer.concat()` sab chunks ko combine karke ek complete buffer banata hai. Yeh final file data hai jo client ko bhejna hai.

**Example:** Agar 3 chunks hain [chunk1, chunk2, chunk3], to concat se ek complete buffer banega.

```typescript
const headers: Record<string, string> = {};
```
**Explanation:** `Record<string, string>` TypeScript ka utility type hai jo key-value pairs ko represent karta hai. Yahan HTTP headers store karne ke liye use kiya gaya hai.

```typescript
if (response.ContentType) {
  headers["Content-Type"] = response.ContentType;
}
```
**Explanation:** Agar R2 response mein ContentType hai (file ka MIME type), to use headers mein add kiya jata hai. Yeh browser ko batata hai ke file ka type kya hai.

**Example:** Image ke liye "image/jpeg", video ke liye "video/mp4"

```typescript
if (response.ContentLength) {
  headers["Content-Length"] = response.ContentLength.toString();
}
```
**Explanation:** File ka size bytes mein header mein add kiya jata hai. Browser isse use karke download progress show kar sakta hai.

```typescript
return new NextResponse(buffer, {
  headers,
});
```
**Explanation:** `NextResponse` create karta hai jo buffer (file data) ko body mein rakhta hai aur headers set karta hai. Yeh response directly browser ko file serve karta hai.

**Result:** Browser file ko download ya display kar sakta hai based on Content-Type.

---

## Components

### FileUpload Component
**File:** `src/components/FileUpload.tsx`

Yeh component file upload functionality provide karta hai. Modal-based UI hai jo user ko file select aur upload karne ki facility deta hai.

#### Line-by-Line Explanation:

```typescript
"use client";
```
**Explanation:** Next.js directive jo specify karti hai ke yeh component client-side par render hoga. Client components mein hooks (useState, useEffect) use kar sakte hain.

**Technical Detail:** Server components by default hote hain, lekin interactivity ke liye client components zaroori hain.

```typescript
import { useState, useRef } from "react";
import axios from "axios";
```
**Explanation:** 
- `useState`: Component state manage karne ke liye hook
- `useRef`: DOM elements ko directly access karne ke liye hook
- `axios`: HTTP client library jo API calls ke liye use hoti hai

```typescript
interface FileUploadProps {
  onUploadSuccess?: () => void;
}
```
**Explanation:** TypeScript interface jo component ke props ko define karta hai. `?` optional parameter indicate karta hai - matlab yeh prop required nahi hai.

**Example:** Parent component se callback function pass kiya ja sakta hai jo upload success par call hoga.

```typescript
export default function FileUpload({ onUploadSuccess }: FileUploadProps) {
```
**Explanation:** Functional component jo props ko destructure karke receive karta hai.

```typescript
const [isModalOpen, setIsModalOpen] = useState(false);
```
**Explanation:** 
- `useState(false)`: Boolean state initialize karta hai with initial value `false`
- `isModalOpen`: Current state value
- `setIsModalOpen`: State update karne ka function

**Usage:** Modal open/close control karne ke liye.

```typescript
const [file, setFile] = useState<File | null>(null);
```
**Explanation:** 
- `File | null`: TypeScript union type - file ya `null` ho sakta hai
- Initial value `null` hai (no file selected)

**File Object:** Browser ka native File object jo file metadata (name, size, type) contain karta hai.

```typescript
const [uploading, setUploading] = useState(false);
```
**Explanation:** Upload process ko track karne ke liye boolean state. `false` means upload nahi ho raha.

```typescript
const fileInputRef = useRef<HTMLInputElement>(null);
```
**Explanation:** 
- `useRef`: DOM reference store karne ke liye
- `<HTMLInputElement>`: TypeScript type jo specify karta hai ke yeh input element ka reference hai
- `null`: Initial value

**Usage:** Programmatically file input ko control karne ke liye (e.g., value reset karna).

```typescript
const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
```
**Explanation:** 
- `async`: Function async hai kyunki API call async operation hai
- `React.FormEvent<HTMLFormElement>`: Form submit event ka type
- `e.preventDefault()`: Default form submission behavior ko prevent karta hai (page refresh nahi hoga)

**Flow:** Jab user form submit karta hai, yeh function call hota hai.

```typescript
if (!file) {
  alert("Please select a file first!");
  return;
}
```
**Explanation:** Validation - agar file select nahi hui, to alert show karta hai aur function se return ho jata hai.

```typescript
setUploading(true);
```
**Explanation:** Upload start hone se pehle loading state set karta hai. Isse UI mein loading indicator show ho sakta hai.

```typescript
const formData = new FormData();
formData.append("file", file);
```
**Explanation:** 
- `FormData`: Browser API jo multipart/form-data create karta hai
- `append("file", file)`: File ko "file" key ke saath formData mein add karta hai

**Why FormData?** File uploads ke liye FormData standard format hai jo binary data ko properly encode karta hai.

```typescript
const response = await axios.post("/api/upload", formData, {
  headers: {
    "Content-Type": "multipart/form-data",
  },
});
```
**Explanation:** 
- `axios.post()`: Axios library ka method jo POST request send karta hai
- `"/api/upload"`: API endpoint URL (relative path)
- `formData`: Request body mein formData send karta hai
- `headers`: Request headers specify karte hain - `multipart/form-data` file uploads ke liye zaroori hai
- `await`: Response ka wait karta hai

**Flow:** Request server par `/api/upload` route ko hit karti hai jo pehle explain ki gayi route hai.

**Axios Benefits:** Axios automatically JSON parse karta hai aur better error handling provide karta hai compared to fetch.

```typescript
const data = response.data;
```
**Explanation:** Axios response mein data directly `response.data` mein hota hai. JSON parsing automatically ho jata hai.

```typescript
if (data.success) {
  setFile(null);
  if (fileInputRef.current) {
    fileInputRef.current.value = "";
  }
  setIsModalOpen(false);
  if (onUploadSuccess) {
    onUploadSuccess();
  }
}
```
**Explanation:** 
- `data.success`: Check karta hai ke upload successful tha
- `setFile(null)`: State reset karta hai
- `fileInputRef.current.value = ""`: File input ko clear karta hai (UI update)
- `setIsModalOpen(false)`: Modal close karta hai
- `onUploadSuccess()`: Parent component ko notify karta hai (agar callback provided hai)

**Flow:** Success par parent component (page.tsx) ko notify hota hai jo files list refresh karta hai.

```typescript
else {
  alert("Upload failed: " + data.error);
}
```
**Explanation:** Agar upload fail hua, to error message show karta hai.

```typescript
catch (error) {
  console.error("Error:", error);
  alert("Something went wrong!");
}
```
**Explanation:** Network errors ya other exceptions handle karta hai. Error console mein log hota hai aur user ko generic message show hota hai.

```typescript
finally {
  setUploading(false);
}
```
**Explanation:** `finally` block hamesha execute hota hai (success ya failure dono cases mein). Yahan loading state reset karta hai.

```typescript
const formatFileSize = (bytes: number) => {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
};
```
**Explanation:** 
- `bytes`: File size in bytes
- `k = 1024`: Conversion factor (1 KB = 1024 bytes)
- `Math.log()`: Logarithm calculate karta hai
- `Math.floor()`: Integer value deta hai
- Formula: Appropriate unit (KB, MB, GB) calculate karta hai based on size
- `Math.round()`: Decimal places ko round off karta hai

**Example:** 
- 1024 bytes → "1 KB"
- 1048576 bytes → "1 MB"
- 1536 bytes → "1.5 KB"

```typescript
<button onClick={() => setIsModalOpen(true)}>
```
**Explanation:** Button click par modal open hota hai. `onClick` event handler `setIsModalOpen(true)` call karta hai.

```typescript
{isModalOpen && (
  <div className="fixed inset-0 z-50 ...">
```
**Explanation:** 
- Conditional rendering: Agar `isModalOpen` true hai, to modal render hota hai
- `fixed inset-0`: Full screen overlay
- `z-50`: High z-index taake modal sabse upar ho

```typescript
<input
  ref={fileInputRef}
  type="file"
  onChange={(e) => {
    const files = e.target.files;
    if (files && files[0]) {
      setFile(files[0]);
    }
  }}
  className="hidden"
  id="file-upload"
/>
```
**Explanation:** 
- `ref={fileInputRef}`: DOM reference attach karta hai
- `type="file"`: File input type
- `onChange`: Jab user file select karta hai, yeh event fire hota hai
- `e.target.files`: Selected files ka array
- `files[0]`: Pehli selected file (multiple files allow nahi hain yahan)
- `setFile(files[0])`: State update karta hai
- `className="hidden"`: Input ko visually hide karta hai (custom label use ho raha hai)

**Flow:** User file select karta hai → onChange fire hota hai → file state update hoti hai → UI mein file name show hota hai.

```typescript
<label htmlFor="file-upload" className="cursor-pointer ...">
```
**Explanation:** 
- `htmlFor="file-upload"`: Input ke saath link karta hai
- `cursor-pointer`: Mouse pointer change karta hai (clickable indicate karta hai)
- Label click par file input automatically trigger hota hai

**UX Benefit:** Custom styled upload area provide karta hai instead of default file input.

```typescript
{file ? file.name : "Click to browse or drag and drop"}
```
**Explanation:** Conditional rendering - agar file selected hai, to file name show hota hai, warna placeholder text.

```typescript
<button
  type="submit"
  disabled={uploading || !file}
  ...
>
  {uploading ? "Uploading..." : "Upload File"}
</button>
```
**Explanation:** 
- `type="submit"`: Form submit karta hai
- `disabled`: Button disable hota hai agar upload chal raha hai ya file select nahi hui
- Conditional text: Uploading state ke mutabiq text change hota hai

---

## Main Page

### Page.tsx
**File:** `src/app/page.tsx`

Yeh main page component hai jo complete media gallery display karta hai aur FileUpload component ko integrate karta hai.

#### Line-by-Line Explanation:

```typescript
"use client";
```
**Explanation:** Client component directive - hooks aur interactivity ke liye zaroori hai.

```typescript
import { useState, useEffect } from "react";
```
**Explanation:** 
- `useState`: Component state management
- `useEffect`: Side effects handle karne ke liye (e.g., API calls on mount)

```typescript
import Image from "next/image";
```
**Explanation:** Next.js optimized Image component jo automatic image optimization provide karta hai (lazy loading, responsive images, etc.).

```typescript
import axios from "axios";
```
**Explanation:** Axios HTTP client library ko import karta hai jo API calls ke liye use hoti hai.

```typescript
import FileUpload from "@/components/FileUpload";
```
**Explanation:** FileUpload component ko import karta hai. `@/` alias hai jo `src/` directory ko point karta hai.

```typescript
interface UploadedFile {
  key: string;
  size: number;
  lastModified?: Date;
  url: string;
}
```
**Explanation:** TypeScript interface jo file object ki structure define karta hai:
- `key`: File ka naam/path
- `size`: File size in bytes
- `lastModified?`: Optional Date object
- `url`: File access karne ka URL

**Usage:** Type safety provide karta hai - TypeScript errors dega agar wrong structure use kiya.

```typescript
function ImageWithFallback({ src, alt, className }: { src: string; alt: string; className?: string }) {
```
**Explanation:** 
- Helper component jo Next.js Image component ko wrap karta hai
- Props destructuring: `src`, `alt`, `className` directly extract kiye gaye hain
- Inline type definition: Props ka type object literal mein define kiya gaya hai

**Why Separate Component?** Reusability aur cleaner code ke liye.

```typescript
<Image
  src={src}
  alt={alt}
  fill
  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
  className={className}
  unoptimized
  priority={false}
/>
```
**Explanation:** 
- `src`: Image source URL
- `alt`: Accessibility ke liye alternative text
- `fill`: Image ko parent container mein fill karta hai (absolute positioning)
- `sizes`: Responsive image sizes - different screen sizes ke liye different sizes
- `unoptimized`: Next.js image optimization disable (kyunki external R2 URL hai)
- `priority={false}`: Lazy loading enable (performance optimization)

```typescript
export default function Home() {
```
**Explanation:** Main page component - Next.js App Router mein `page.tsx` default export hota hai.

```typescript
const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
```
**Explanation:** 
- `UploadedFile[]`: TypeScript type jo array of UploadedFile objects specify karta hai
- Initial value empty array `[]`

**Usage:** Gallery mein display hone wali files store karta hai.

```typescript
const [loadingFiles, setLoadingFiles] = useState(false);
```
**Explanation:** Files fetch karne ki loading state track karta hai.

```typescript
const fetchFiles = async () => {
  setLoadingFiles(true);
  try {
    const response = await axios.get("/api/list-files");
    const data = response.data;
    if (data.success) {
      setUploadedFiles(data.files);
    }
  } catch (error) {
    console.error("Error fetching files:", error);
  } finally {
    setLoadingFiles(false);
  }
};
```
**Explanation:** 
- `async`: Function async hai kyunki API call async operation hai
- `setLoadingFiles(true)`: Loading start karta hai
- `axios.get("/api/list-files")`: GET request send karta hai using axios
- `response.data`: Axios response mein data directly `data` property mein hota hai (automatic JSON parsing)
- `data.success`: Check karta hai ke API call successful tha
- `setUploadedFiles(data.files)`: Files array ko state mein store karta hai
- `catch`: Error handle karta hai
- `finally`: Loading state reset karta hai (hamesha execute hota hai)

**Flow:** 
1. Loading start
2. API call (axios.get)
3. Response data extract (response.data)
4. State update
5. Loading end

**Axios Benefits:** 
- Automatic JSON parsing (no need for `.json()`)
- Better error handling
- Request/response interceptors support
- Automatic request/response transformation

```typescript
useEffect(() => {
  fetchFiles();
}, []);
```
**Explanation:** 
- `useEffect`: Side effect execute karta hai
- Empty dependency array `[]`: Sirf component mount par execute hota hai (ek baar)
- `fetchFiles()`: Component load hone par files fetch karta hai

**Lifecycle:** Component mount → useEffect execute → fetchFiles call → Files load

```typescript
const isImageFile = (filename: string) => {
  const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".avif", ".bmp", ".ico"];
  return imageExtensions.some((ext) => 
    filename.toLowerCase().endsWith(ext)
  );
};
```
**Explanation:** 
- `filename`: File ka naam
- `imageExtensions`: Array of image file extensions
- `.toLowerCase()`: Case-insensitive comparison ke liye lowercase mein convert
- `.endsWith(ext)`: Check karta hai ke filename specific extension se end hota hai
- `.some()`: Array method jo check karta hai ke koi bhi extension match hota hai

**Example:** 
- `"photo.jpg"` → `true`
- `"document.pdf"` → `false`

**Usage:** File type determine karne ke liye taake appropriate rendering ho (image vs video vs other).

```typescript
const isVideoFile = (filename: string) => {
  const videoExtensions = [".mp4", ".webm", ".ogg", ".mov", ".avi", ".mkv"];
  return videoExtensions.some((ext) => 
    filename.toLowerCase().endsWith(ext)
  );
};
```
**Explanation:** Similar to `isImageFile` but for video files.

```typescript
const formatFileSize = (bytes: number) => {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
};
```
**Explanation:** Same function as FileUpload component - bytes ko human-readable format mein convert karta hai.

```typescript
<FileUpload onUploadSuccess={fetchFiles} />
```
**Explanation:** 
- FileUpload component render karta hai
- `onUploadSuccess={fetchFiles}`: Callback prop pass karta hai
- Upload success par `fetchFiles` call hoga jo files list refresh karega

**Flow:** Upload → Success → fetchFiles call → New files load → Gallery update

```typescript
<button onClick={fetchFiles} disabled={loadingFiles}>
```
**Explanation:** 
- Refresh button jo manually files list refresh kar sakta hai
- `onClick={fetchFiles}`: Click par fetchFiles call hota hai
- `disabled={loadingFiles}`: Loading ke dauran button disable hota hai

```typescript
{loadingFiles ? (
  <div>Loading spinner...</div>
) : uploadedFiles.length === 0 ? (
  <div>Empty state...</div>
) : (
  <div>Gallery grid...</div>
)}
```
**Explanation:** 
- Conditional rendering: 3 states handle karta hai
- `loadingFiles`: Loading state
- `uploadedFiles.length === 0`: Empty state (no files)
- Else: Files gallery display

**Ternary Chaining:** Nested ternary operators se multiple conditions handle kiye gaye hain.

```typescript
{uploadedFiles.map((file) => (
  <div key={file.key}>
```
**Explanation:** 
- `.map()`: Array ko iterate karke har file ke liye component render karta hai
- `key={file.key}`: React ko unique identifier deta hai (performance optimization)

**React Key:** Har list item ko unique key dena zaroori hai taake React efficiently update kar sake.

```typescript
{isImageFile(file.key) ? (
  <div className="aspect-square ...">
    <ImageWithFallback
      src={file.url}
      alt={file.key}
      className="object-cover ..."
    />
  </div>
) : isVideoFile(file.key) ? (
  <div className="aspect-square ...">
    <video
      src={file.url}
      controls
      preload="metadata"
    >
      Your browser does not support the video tag.
    </video>
  </div>
) : (
  <div>File icon...</div>
)}
```
**Explanation:** 
- Conditional rendering based on file type
- `isImageFile()`: Image files ke liye Image component
- `isVideoFile()`: Video files ke liye video element
- Else: Generic file icon
- `aspect-square`: 1:1 aspect ratio maintain karta hai
- `controls`: Video player controls show karta hai
- `preload="metadata"`: Video metadata preload karta hai (performance)

**Flow:** File type check → Appropriate component render

```typescript
<p>{file.key.split("-").slice(1).join("-")}</p>
```
**Explanation:** 
- `file.key.split("-")`: Filename ko "-" se split karta hai (array banata hai)
- `.slice(1)`: Pehli element (timestamp) ko skip karta hai
- `.join("-")`: Remaining parts ko "-" se join karta hai

**Example:** 
- Input: `"1703123456789-photo.jpg"`
- Split: `["1703123456789", "photo.jpg"]`
- Slice: `["photo.jpg"]`
- Join: `"photo.jpg"`

**Purpose:** Timestamp ko hide karke original filename show karta hai.

```typescript
<p>{formatFileSize(file.size)}</p>
```
**Explanation:** File size ko human-readable format mein display karta hai.

---

## High-Level Flow Explanation

### Complete System Flow:

1. **Initial Load (Page Mount)**
   - User page open karta hai
   - `useEffect` trigger hota hai
   - `fetchFiles()` call hota hai
   - GET request `/api/list-files` ko jati hai
   - API R2 se files list fetch karti hai
   - Response frontend ko milta hai
   - `uploadedFiles` state update hota hai
   - Gallery render hota hai

2. **File Upload Flow**
   - User "Upload Media" button click karta hai
   - Modal open hota hai
   - User file select karta hai
   - File state mein store hoti hai
   - User "Upload File" button click karta hai
   - `handleUpload` function call hota hai
   - FormData create hota hai
   - POST request `/api/upload` ko jati hai
   - API file ko R2 mein upload karti hai
   - Success response aata hai
   - Modal close hota hai
   - `onUploadSuccess` callback call hota hai
   - `fetchFiles()` automatically call hota hai
   - Gallery refresh hota hai with new file

3. **File Display Flow**
   - Gallery mein har file ke liye card render hota hai
   - File type check hota hai (image/video/other)
   - Appropriate component render hota hai
   - Image files: Next.js Image component
   - Video files: HTML video element
   - Other files: Generic icon
   - File name aur size display hota hai

4. **File Access Flow**
   - Image/video display ke liye `file.url` use hota hai
   - URL format: `/api/get-file?filename=...`
   - Browser request send karta hai
   - API route R2 se file fetch karti hai
   - File data stream format mein aata hai
   - Stream ko buffer mein convert kiya jata hai
   - Response browser ko milta hai
   - Browser file ko render karta hai

### Data Flow Diagram:

```
User Action
    ↓
Frontend Component (FileUpload.tsx)
    ↓
API Route (/api/upload)
    ↓
Cloudflare R2 Bucket
    ↓
Success Response
    ↓
Callback (onUploadSuccess)
    ↓
Refresh Files List
    ↓
API Route (/api/list-files)
    ↓
R2 Bucket (List Objects)
    ↓
Files Array Response
    ↓
State Update (uploadedFiles)
    ↓
Gallery Re-render
    ↓
File Display
    ↓
User Clicks/Views File
    ↓
API Route (/api/get-file)
    ↓
R2 Bucket (Get Object)
    ↓
File Stream
    ↓
Buffer Conversion
    ↓
Response to Browser
    ↓
File Rendered
```

### Key Concepts Explained:

1. **State Management:** React hooks (`useState`) se component state manage hoti hai. State change par component re-render hota hai.

2. **Async Operations:** File uploads aur API calls async hote hain. `async/await` syntax se inhe handle kiya jata hai.

3. **Event Handling:** User interactions (clicks, form submissions) event handlers se handle hote hain.

4. **API Routes:** Next.js App Router mein API routes server-side execute hoti hain. Yeh backend functionality provide karti hain.

5. **Type Safety:** TypeScript interfaces se data structures define hote hain. Yeh compile-time errors prevent karta hai.

6. **Conditional Rendering:** Different states (loading, empty, data) ke liye different UI render hota hai.

7. **Stream Handling:** Large files ko efficiently handle karne ke liye streams use hote hain. Data chunks mein process hota hai.

8. **Error Handling:** Try-catch blocks se errors handle kiye jate hain. User ko appropriate feedback milta hai.

---

## Examples with Code Snippets

### Example 1: File Upload Process

```typescript
// User file select karta hai
onChange={(e) => {
  const files = e.target.files;  // FileList object
  if (files && files[0]) {
    setFile(files[0]);  // File object state mein store
  }
}}

// Upload button click
const formData = new FormData();
formData.append("file", file);  // File ko FormData mein add

// API call using axios
const response = await axios.post("/api/upload", formData, {
  headers: {
    "Content-Type": "multipart/form-data",  // File upload ke liye zaroori header
  },
});
const data = response.data;  // Axios automatically JSON parse karta hai
```

### Example 2: Files List Fetching

```typescript
// Component mount par
useEffect(() => {
  fetchFiles();  // Automatic call
}, []);

// Manual refresh
<button onClick={fetchFiles}>Refresh</button>

// API call using axios
const response = await axios.get("/api/list-files");  // GET request
const data = response.data;  // Axios automatically JSON parse karta hai
setUploadedFiles(data.files);  // State update
```

### Example 3: File Type Detection

```typescript
// Image check
const isImage = isImageFile("photo.jpg");  // true
const isImage2 = isImageFile("document.pdf");  // false

// Video check
const isVideo = isVideoFile("movie.mp4");  // true

// Usage in rendering
{isImageFile(file.key) ? (
  <Image src={file.url} />  // Image render
) : isVideoFile(file.key) ? (
  <video src={file.url} />  // Video render
) : (
  <FileIcon />  // Generic icon
)}
```

### Example 4: Filename Processing

```typescript
// Original filename with timestamp
const key = "1703123456789-my-photo.jpg";

// Timestamp remove karna
const parts = key.split("-");  // ["1703123456789", "my", "photo.jpg"]
const withoutTimestamp = parts.slice(1);  // ["my", "photo.jpg"]
const displayName = withoutTimestamp.join("-");  // "my-photo.jpg"

// Result: User ko "my-photo.jpg" dikhega instead of "1703123456789-my-photo.jpg"
```

### Example 5: Stream to Buffer Conversion

```typescript
// R2 se stream aata hai
const response = await r2Client.send(command);
const body = response.Body;  // ReadableStream

// Stream ko chunks mein read karna
const chunks = [];
const reader = body.getReader();
while (true) {
  const { done, value } = await reader.read();
  if (done) break;  // Stream end
  if (value) chunks.push(value);  // Chunk store
}

// Chunks ko combine karke buffer banana
const buffer = Buffer.concat(chunks);  // Complete file data
```

---

## Summary

Yeh system ek complete media management solution hai jo:

1. **File Upload:** Users files upload kar sakte hain jo R2 mein store hoti hain
2. **File Listing:** Sabhi uploaded files ki list display hoti hai
3. **File Display:** Images aur videos directly browser mein render hote hain
4. **File Access:** Proxy route se files securely serve hoti hain

**Technology Stack:**
- **Frontend:** React, Next.js, TypeScript
- **Backend:** Next.js API Routes
- **Storage:** Cloudflare R2 (S3-compatible)
- **SDK:** AWS SDK for JavaScript v3

**Key Features:**
- Type-safe code (TypeScript)
- Error handling
- Loading states
- Responsive UI
- Optimized image rendering
- Stream-based file handling

Yeh explanation aapko system ki complete understanding deti hai - har line ka purpose, data flow, aur implementation details ke saath.
