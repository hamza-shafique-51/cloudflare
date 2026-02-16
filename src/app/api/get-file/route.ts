import { r2Client, BUCKET_NAME } from "@/lib/r2-client";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get("filename");

    if (!filename) {
      return NextResponse.json(
        { error: "Filename is required" },
        { status: 400 }
      );
    }

    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: filename,
    });

    const response = await r2Client.send(command);

    if (!response.Body) {
      return NextResponse.json(
        { error: "File not found" },
        { status: 404 }
      );
    }
    const chunks: Uint8Array[] = [];
    const body = response.Body as any;
    
    if (body instanceof ReadableStream) {
      const reader = body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }
    } else if (body[Symbol.asyncIterator]) {
      for await (const chunk of body) {
        chunks.push(chunk);
      }
    } else {
      // If it's already a buffer or Uint8Array
      chunks.push(Buffer.from(body));
    }
    
    const buffer = Buffer.concat(chunks);

    const headers: Record<string, string> = {};
    
    if (response.ContentType) {
      headers["Content-Type"] = response.ContentType;
    }
    
    if (response.ContentLength) {
      headers["Content-Length"] = response.ContentLength.toString();
    }

    return new NextResponse(buffer, {
      headers,
    });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json(
      { error: "File not found" },
      { status: 404 }
    );
  }
}