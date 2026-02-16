import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: files, error } = await supabase
      .from("files")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase fetch error:", error);
      return NextResponse.json(
        { error: "Failed to fetch files" },
        { status: 500 }
      );
    }

    // Transform Supabase data to match frontend expectations
    const transformedFiles = (files || []).map((file) => ({
      id: file.id,
      key: file.filename,
      url: file.url, // This is the Cloudflare R2 URL
      size: file.file_size,
      lastModified: new Date(file.created_at),
      originalFilename: file.original_filename,
      contentType: file.content_type,
    }));

    return NextResponse.json({
      success: true,
      files: transformedFiles,
    });
  } catch (error) {
    console.error("List files error:", error);
    return NextResponse.json(
      { error: "Failed to list files" },
      { status: 500 }
    );
  }
}
