-- Create the cover-images storage bucket (public read)
INSERT INTO storage.buckets (id, name, public)
VALUES ('cover-images', 'cover-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload cover images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'cover-images');

-- Allow authenticated users to update/replace their uploads
CREATE POLICY "Authenticated users can update cover images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'cover-images');

-- Allow public read access
CREATE POLICY "Public can read cover images"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'cover-images');
