import { r2Client, BUCKET_NAME } from "@/lib/r2-client";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const timestamp = Date.now();
    const filename = `${timestamp}-${file.name}`;

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: filename,
      Body: buffer,
      ContentType: file.type,
    });

    await r2Client.send(command);

    const fileUrl = `${process.env.R2_PUBLIC_URL}/${filename}`;

    // Save file metadata to Supabase
    const supabase = await createClient();
    const { data: fileData, error: supabaseError } = await supabase
      .from("files")
      .insert({
        url: fileUrl,
        filename: filename,
        original_filename: file.name,
        file_size: file.size,
        content_type: file.type || null,
      })
      .select()
      .single();

    if (supabaseError) {
      console.error("Supabase insert error:", supabaseError);
      // Still return success since file was uploaded to R2
      // You might want to handle this differently based on your requirements
    }

    return NextResponse.json({
      success: true,
      url: fileUrl,
      filename: filename,
      supabaseId: fileData?.id || null,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 }
    );
  }
}