# Holo Card Editor

A powerful web-based tool for creating stunning, holographic trading cards. Design your own custom cards with 3D parallax effects, foil textures, and high-quality export options.

![Holo Card Example](public/ex_picture/CardExample.png)
![Holo Card Example](public/ex_picture/PreviewGif.gif)

## Features

*   **3D Parallax Preview**: Interactive 3D card that reacts to mouse movement and device orientation (gyroscope on mobile).
*   **Customizable Content**: Edit names, stats, descriptions, card types, and roles.
*   **Layered Design System**:
    *   **Main Image**: Upload your own character art with position, scale, and rotation controls.
    *   **Background**: Custom background images with blur and opacity settings.
    *   **Patterns & Foils**: Choose from various holographic patterns (Cosmos, Galaxy, geometric, etc.) and apply foil effects.
    *   **Stickers**: Add multiple decorative stickers, resize, rotate, and layer them.
*   **Export**: High-quality PNG export (2x pixel ratio) preserving transparency and effects.
*   **Save/Load**: Save your card data as a JSON file and load it back anytime to continue editing.
*   **Responsive UI**: A collapsible control panel for a distraction-free preview experience.

## Tech Stack

*   **React 19**: Frontend library for building the user interface.
*   **Vite**: Fast build tool and development server.
*   **CSS Modules**: Scoped styling for components.
*   **html-to-image**: For capturing the DOM and exporting as an image.
*   **framer-motion**: For smooth UI transitions.

*   **AI**: *AI is being used in the CSS editor.*

## Getting Started

### Prerequisites

*   Node.js (v18 or higher recommended)
*   npm or yarn

### Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/your-username/holo-card-editor.git
    cd holo-card-editor
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

3.  Start the development server:
    ```bash
    npm run dev
    ```
    Or click BAT.File: `start-dev.bat`


4.  Open your browser and navigate to `http://localhost:5173` (or the port shown in your terminal).

## Usage

1.  **Edit Profile**: Use the **Profile Info** section to set the card name, HP, stats, and description.
2.  **Upload Images**: Go to **Images & Background** to upload your main character and background. Use the sliders to position them perfectly.
3.  **Add Effects**: In **Card Design**, choose a **Pattern** (like 'Cosmos') and adjust the **Rarity Style** (Holo, Gold, Rainbow).
4.  **Decorate**: Add stickers in the **Decorations** section to add flair.
5.  **Export**: Click **Export PNG** to download your creation!
6.  **Save**: Don't forget to **Save JSON** if you want to edit this card later.

## License

This project is licensed under the GPL-3.0 License.

## Support me

If you like my work, please consider supporting me on [Stripe](https://buy.stripe.com/bJecN70x6e9P1lOa0rfQI00).

Thank you for using my tool!

---
#### attribution

<sub>- Assets from Github [simeydotme](https://github.com/simeydotme/pokemon-cards-css)</sub>  