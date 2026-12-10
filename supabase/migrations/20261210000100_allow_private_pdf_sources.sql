update storage.buckets
set file_size_limit = greatest(file_size_limit, 2097152),
    allowed_mime_types = case
      when allowed_mime_types is null or 'application/pdf' = any(allowed_mime_types)
        then allowed_mime_types
      else array_append(allowed_mime_types, 'application/pdf')
    end
where id = 'playlearn-sources' and public = false;
