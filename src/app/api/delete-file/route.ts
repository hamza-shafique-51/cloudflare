import { r2Client, BUCKET_NAME } from "@/lib/r2-client";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fileId = searchParams.get("id");
    const filename = searchParams.get("filename");

    if (!fileId && !filename) {
      return NextResponse.json(
        { error: "File ID or filename is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    let fileToDelete = null;
    let deleteFilename = filename;

    // If fileId is provided, fetch file details from Supabase
    if (fileId) {
      const { data: file, error: fetchError } = await supabase
        .from("files")
        .select("id, filename")
        .eq("id", fileId)
        .single();

      if (fetchError || !file) {
        return NextResponse.json(
          { error: "File not found in Supabase" },
          { status: 404 }
        );
      }

      fileToDelete = file;
      deleteFilename = file.filename;
    }

    if (!deleteFilename) {
      return NextResponse.json(
        { error: "Filename not found" },
        { status: 400 }
      );
    }

    // Delete from Cloudflare R2
    try {
      const deleteCommand = new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: deleteFilename,
      });
      await r2Client.send(deleteCommand);
    } catch (r2Error) {
      console.error("R2 delete error:", r2Error);
      // Continue to delete from Supabase even if R2 delete fails
      // You might want to handle this differently based on your requirements
    }

    // Delete from Supabase
    let supabaseDeleteError = null;
    if (fileId) {
      const { error } = await supabase
        .from("files")
        .delete()
        .eq("id", fileId);
      supabaseDeleteError = error;
    } else if (deleteFilename) {
      const { error } = await supabase
        .from("files")
        .delete()
        .eq("filename", deleteFilename);
      supabaseDeleteError = error;
    }

    if (supabaseDeleteError) {
      console.error("Supabase delete error:", supabaseDeleteError);
      return NextResponse.json(
        { error: "Failed to delete from Supabase" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (error) {
    console.error("Delete error:", error);
    return NextResponse.json(
      { error: "Delete failed" },
      { status: 500 }
    );
  }
}
