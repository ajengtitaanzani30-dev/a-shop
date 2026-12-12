<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class UploadController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:4096'],
            'folder' => ['nullable', 'in:products,reviews,avatars,stores'],
        ]);

        $folder = $validated['folder'] ?? 'products';
        $file = $request->file('file');
        $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
        $path = $file->storeAs("uploads/{$folder}", $filename, 'public');

        $url = rtrim((string) config('app.url'), '/').'/storage/'.$path;

        return response()->json([
            'message' => 'Gambar berhasil diunggah.',
            'path' => $path,
            'url' => $url,
        ], 201);
    }
}
