from PIL import Image, ImageDraw

def create_icon(size):
    # Create a new image with a red background
    img = Image.new('RGB', (size, size), '#FF0000')
    draw = ImageDraw.Draw(img)
    
    # Draw white play button
    play_button_points = [
        (int(size * 0.3), int(size * 0.2)),
        (int(size * 0.3), int(size * 0.8)),
        (int(size * 0.8), int(size * 0.5))
    ]
    draw.polygon(play_button_points, fill='white')
    
    # Draw white filter line
    line_width = max(1, int(size * 0.1))
    draw.line(
        [(int(size * 0.1), int(size * 0.9)), 
         (int(size * 0.9), int(size * 0.1))],
        fill='white',
        width=line_width
    )
    
    return img

# Generate icons for different sizes
sizes = [16, 48, 128]
for size in sizes:
    icon = create_icon(size)
    icon.save(f'assets/icon{size}.png', 'PNG')

print("Icons generated successfully!") 