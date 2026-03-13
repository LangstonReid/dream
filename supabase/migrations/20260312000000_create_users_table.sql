-- Create users_profiles table
CREATE TABLE IF NOT EXISTS public.users_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  email TEXT NOT NULL,
  photo_url TEXT,
  occupation TEXT,
  personal_link TEXT,
  tenant_id UUID,
  user_role TEXT NOT NULL DEFAULT 'user',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.users_profiles ENABLE ROW LEVEL SECURITY;

-- 1. Create policy to allow authenticated users to view all users
CREATE POLICY "View all users" 
ON public.users_profiles 
FOR SELECT 
TO authenticated 
USING (true);

-- 2. Create policy to allow authenticated users to update their own profile
CREATE POLICY "Update own user" 
ON public.users_profiles 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- 3. Create policy to allow authenticated users to delete their own profile
CREATE POLICY "Delete own user" 
ON public.users_profiles 
FOR DELETE 
TO authenticated 
USING (auth.uid() = id);

-- 4. DB Trigger to automatically create a user profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users_profiles (id, email, name, photo_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'name',
    NEW.raw_user_meta_data->>'photo_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind the trigger to the auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- We can drop the "Insert own user" policy entirely because inserts are handled Server-side via triggers
