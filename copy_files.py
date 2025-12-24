import os

def is_text_file(filepath):
    """Check if file is likely a text file (skip binaries)."""
    try:
        with open(filepath, 'rb') as f:
            chunk = f.read(1024)
        if b'\0' in chunk:  # Detect null byte → probably binary
            return False
        return True
    except Exception:
        return False

def collect_files(root_dir, output_file="project_dump.txt"):
    with open(output_file, "w", encoding="utf-8") as out:
        for dirpath, _, filenames in os.walk(root_dir):
            for filename in filenames:
                filepath = os.path.join(dirpath, filename)
                
                # Skip the output file itself to avoid recursion
                if filepath.endswith(output_file):
                    continue

                if not is_text_file(filepath):
                    out.write(f"\n# [Skipped binary or unreadable file: {filepath}]\n")
                    continue

                try:
                    with open(filepath, "r", encoding="utf-8") as f:
                        content = f.read()
                except Exception as e:
                    out.write(f"\n# [Error reading {filepath}: {e}]\n")
                    continue

                rel_path = os.path.relpath(filepath, root_dir)
                out.write(f"\n\n{'='*80}\n# File: {rel_path}\n{'='*80}\n")
                out.write(content)
                out.write("\n")
    
    print(f"✅ All files collected into: {output_file}")

if __name__ == "__main__":
    # Use the current folder as the root (where this script is placed)
    collect_files(os.getcwd())
