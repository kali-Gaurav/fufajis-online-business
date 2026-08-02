# Fufaji Customer App: Design System
## Visual Language, Components, & Accessibility

**Version**: 1.0  
**Date**: 2026-07-09  
**Owner**: Gaurav (Fufaji)  
**Status**: Foundation Spec

---

## 1. Color Palette

### Primary Colors
- **Brand Green**: `#2ECC71` (CTAs, highlights, success states)
- **Neutral Dark**: `#1A1A1A` (Text, headers)
- **Neutral Light**: `#F5F5F5` (Backgrounds, cards)

### Semantic Colors
- **Success**: `#27AE60` (Order confirmed, payment success, availability)
- **Warning**: `#F39C12` (Low stock, price updates, cautionary messages)
- **Danger**: `#E74C3C` (Out of stock, payment failure, errors, deletion)
- **Info**: `#3498DB` (Informational messages, rider arriving)

### Neutral Palette
- **Text Primary**: `#1A1A1A` (Headlines, body text)
- **Text Secondary**: `#7F8C8D` (Subtext, captions, disabled)
- **Text Tertiary**: `#BDC3C7` (Subtle, very light)
- **Background**: `#FFFFFF` (Screen background, cards)
- **Background Secondary**: `#F5F5F5` (Alternate sections, disabled)
- **Border**: `#E8E8E8` (Lines, separators)

### Dark Mode (Future)
- **Background**: `#121212`
- **Text Primary**: `#FFFFFF`
- **Text Secondary**: `#B0B0B0`
- **Accent**: `#4EDD89` (Brighter green for contrast)

---

## 2. Typography

### Font Family
- **Primary Font**: Roboto (system default on Android)
  - Fallback: -apple-system, BlinkMacSystemFont, Segoe UI (for web preview)
  - Download: Google Fonts (included in Flutter by default)

### Font Sizes & Weights

| Use Case | Size | Weight | Line Height |
|----------|------|--------|-------------|
| **H1** - Main heading (Order ID, screen titles) | 24px | 700 | 32px |
| **H2** - Section headers (Cart, Checkout) | 20px | 700 | 28px |
| **H3** - Subsection headers | 16px | 600 | 24px |
| **Body** - Main text (Product name, descriptions) | 14px | 400 | 20px |
| **Body Small** - Captions, secondary text | 12px | 400 | 18px |
| **Label** - Form labels, button text | 14px | 600 | 20px |
| **Label Small** - Prices, tags | 12px | 600 | 18px |
| **Caption** - Timestamps, metadata | 11px | 400 | 16px |

### Text Styles
- **Default Line Height**: 1.5x font size
- **Heading Line Height**: 1.3x font size
- **Letter Spacing**: 0 (standard, no custom spacing needed)
- **Text Alignment**: Left-aligned (except prices, which are right-aligned in cart/checkout)

---

## 3. Spacing System

### Spacing Scale (8px Grid)
- `4px` - Minimal spacing (rare)
- `8px` - Xs (icon spacing, small gaps)
- `12px` - Sm (between related elements)
- `16px` - Md (standard section spacing)
- `20px` - Lg (between major sections)
- `24px` - Xl (page-level spacing)
- `32px` - 2Xl (large gaps, top/bottom padding)

### Padding Guidelines
- **Card Content**: 16px (all sides)
- **Screen Padding**: 16px (horizontal), 20px (vertical top)
- **Section Spacing**: 20px (between sections)
- **Input Fields**: 12px (vertical), 16px (horizontal)
- **Button Padding**: 16px (vertical), 20px (horizontal)

### Margin Guidelines
- **Between List Items**: 12px
- **Between Sections**: 20px
- **Top of Screen**: 0px (below header)
- **Bottom of Screen**: 20px (above buttons/nav)

---

## 4. Component Library

### 4.1 Buttons

#### Primary Button (CTA)
- **Color**: Brand Green (`#2ECC71`)
- **Text Color**: White (`#FFFFFF`)
- **Padding**: 16px vertical, 20px horizontal
- **Border Radius**: 8px
- **Font**: Label (14px, 600)
- **State Changes**:
  - **Pressed**: Darken to `#27AE60` (10% darker)
  - **Disabled**: Grey background `#BDBDBD`, text `#757575`
  - **Loading**: Show spinner overlay, disable interaction
- **Width**: Full-width (on mobile) or auto (on tablet)
- **Shadow**: Subtle, 2px blur (`0 2px 4px rgba(0,0,0,0.1)`)

#### Secondary Button
- **Color**: Background `#F5F5F5`, Text `#1A1A1A`
- **Border**: 1px solid `#E8E8E8`
- **Padding**: Same as primary
- **Behavior**: Same state changes
- **Usage**: "Continue Shopping", "Skip", etc.

#### Text Button / Link
- **Color**: Brand Green (`#2ECC71`)
- **No Background**: Transparent
- **No Border**: No
- **Padding**: 0 (inherits from text)
- **Underline**: None (rely on color for affordance)
- **Usage**: "Forgot Password?", "View Details", "Learn More"

#### Icon Button
- **Size**: 48px × 48px (touch target, min 44px per iOS guidelines)
- **Icon**: 24px inside button
- **Background**: Transparent or light tint on hover
- **Usage**: Back button, cart, account, search

#### Quantity Selector Button
- **Layout**: `[-] [Qty] [+]`
- **Button Size**: 40px × 40px (tappable)
- **Text Size**: Label (14px, 600)
- **Border**: 1px `#E8E8E8`
- **Spacing Between**: 8px
- **States**:
  - **Minus Disabled** (qty=1): Greyed out
  - **Plus Disabled** (qty=max): Greyed out
  - **Pressed**: Background tint

### 4.2 Product Cards

#### Home / Search Grid Card (Ultra-Minimal)
```
┌──────────────┐
│              │
│   [Image]    │ ← 100% width of card
│              │ ← Aspect ratio 1:1 (square)
├──────────────┤
│ Product Name │ ← 1 line, truncate
│              │
│ ₹Price [Add] │ ← Price left, button right
└──────────────┘
```

**Specifications**:
- **Width**: 50% of screen (2-column) or 100% (1-column)
- **Padding**: 8px (margin between cards: 8px)
- **Image Height**: Auto (1:1 aspect ratio)
- **Border Radius**: 8px
- **Background**: White
- **Border**: None (shadow instead)
- **Shadow**: `0 2px 8px rgba(0,0,0,0.08)`

**Text Layout**:
- **Product Name**: Body (14px, 400), Dark text, 1 line
- **Price**: Label (14px, 600), Brand Green, right-aligned
- **[Add] Button**: Icon button (40×40) or small CTA text button

**States**:
- **Out of Stock**: 
  - Image: 50% opacity overlay
  - Replace [Add] with [Notify Me] button
- **Hover** (on web): Light shadow increase, slight scale up

### 4.3 Input Fields

#### Text Input
- **Border**: 1px `#E8E8E8` (unfocused)
- **Border on Focus**: 2px `#2ECC71` (brand green)
- **Padding**: 12px vertical, 16px horizontal
- **Border Radius**: 8px
- **Font**: Body (14px, 400)
- **Placeholder**: Text Secondary (`#7F8C8D`)
- **Background**: White
- **Height**: 44px (min touch target)

#### Password Input
- **Same as text input**, but:
- **Show/Hide Toggle**: Eye icon on right side
- **Character Masking**: Hide password by default

#### Number Input
- **Keyboard Type**: Numeric
- **Prevent Non-Numeric**: Client-side validation
- **Thousands Separator**: Optional (e.g., ₹1,000)

#### Textarea
- **Min Height**: 80px
- **Max Height**: 200px (scrollable after)
- **Same border/padding as text input**
- **Resize**: Not resizable on mobile, resizable on tablet

#### Dropdown / Select
- **Border**: Same as text input
- **Padding**: 12px vertical, 16px horizontal
- **Arrow Icon**: Right side, Brand Green
- **Mobile Behavior**: Native select picker
- **Tablet/Web Behavior**: Dropdown menu, 4-6 items visible

### 4.4 Checkboxes & Radio Buttons

#### Checkbox
- **Size**: 20px × 20px
- **Border**: 2px `#E8E8E8` (unchecked)
- **Border Radius**: 4px
- **Checked State**: 
  - **Background**: Brand Green
  - **Icon**: White checkmark
- **Pressed State**: Slight scale down + shadow
- **Disabled**: Greyed out (`#BDBDBD`)

#### Radio Button
- **Size**: 20px × 20px
- **Border**: 2px `#E8E8E8` (unchecked)
- **Border Radius**: 50% (circle)
- **Checked State**:
  - **Outer Border**: Brand Green (2px)
  - **Inner Dot**: Brand Green (8px diameter)
- **Disabled**: Greyed out

### 4.5 Cards

#### Product Detail Card
```
┌─────────────────────┐
│   [Product Image]   │ ← 100% width, auto height (1:1 aspect)
│                     │
│ Onion - 1kg         │ ← H3 header
│ ⭐ 4.8 (42)        │ ← Rating + count
│                     │
│ Fresh, organic...   │ ← Body text, 1-2 lines
│                     │
│ VARIANTS:           │ ← H3
│ ☐ 500g  ₹25 (₹50/kg)
│ ☑ 1kg   ₹45 (₹45/kg)
│ ☐ 2kg   ₹85 (₹42.50/kg) ⭐
│                     │
│ QUANTITY:           │ ← H3
│ [-] 1 [+]           │
│ Total: ₹45 × 1 = ₹45
│                     │
│ [ADD TO CART]       │ ← Primary button, full-width
└─────────────────────┘
```

**Card Padding**: 16px (all sides)
**Border Radius**: 8px
**Shadow**: `0 2px 8px rgba(0,0,0,0.08)`
**Background**: White

#### Summary Card (Cart/Checkout)
```
┌─────────────────────┐
│ Subtotal:  ₹245     │ ← Body text
│ Delivery:  ₹0       │
│ Taxes:     ₹24.50   │
│ ─────────────────   │ ← Separator line
│ TOTAL:     ₹269.50  │ ← H2, bold
└─────────────────────┘
```

**Background**: Light grey `#F5F5F5`
**Padding**: 16px
**Border**: None
**Border Radius**: 8px

### 4.6 Badges & Tags

#### In-Stock Badge
- **Background**: Success green `#27AE60`
- **Text**: White
- **Padding**: 4px 8px
- **Border Radius**: 4px
- **Font**: Label Small (12px, 600)
- **Text**: "In stock" or "Low stock"

#### Out-of-Stock Badge
- **Background**: Danger red `#E74C3C`
- **Text**: White
- **Text**: "Out of stock"

#### "Best Value" Badge
- **Background**: Warning orange `#F39C12`
- **Text**: White
- **Text**: "⭐ Best Value"

#### Coupon / Promo Badge
- **Background**: Brand Green `#2ECC71`
- **Text**: White
- **Text**: "SUMMER20: 20% off"

### 4.7 Dividers & Separators

#### Horizontal Line
- **Color**: Border `#E8E8E8`
- **Height**: 1px
- **Margin**: 16px vertical

#### Section Divider
- **Color**: Border `#E8E8E8`
- **Height**: 1px
- **Full-width**: Yes
- **Usage**: Between major sections

### 4.8 Loading States

#### Skeleton Loader (Preferred)
- **Shape**: Rounded rectangle, same size as real component
- **Color**: Animated gradient from `#E0E0E0` to `#F0F0F0`
- **Animation**: Shimmer effect (left to right, 1.5s loop)
- **Usage**: Product cards, text blocks, images
- **Never Use**: Circular spinners / progress indicators

#### Text Placeholder
- **Color**: Text Secondary `#7F8C8D`
- **Text**: "Loading..." or "Please wait..."
- **Font**: Body (14px, 400)

### 4.9 Modals & Dialogs

#### Confirmation Modal
```
┌─────────────────────────┐
│  ⚠️ Confirm Action      │ ← Header (H2)
├─────────────────────────┤
│                         │
│ Are you sure you want   │
│ to remove this item?    │ ← Body text
│                         │
├─────────────────────────┤
│ [CANCEL]  [REMOVE]      │ ← Buttons
│                         │
└─────────────────────────┘
```

**Width**: 90% of screen, max 400px
**Padding**: 20px
**Border Radius**: 12px
**Shadow**: `0 8px 32px rgba(0,0,0,0.15)` (elevated)
**Animation**: Fade in + slide up from bottom

#### Error Modal
- **Header Icon**: ❌ or ⚠️
- **Header Text**: Error name (e.g., "Payment Failed")
- **Body**: Detailed error message
- **Buttons**: [Retry] or [OK]

#### Info Modal
- **Header Icon**: ℹ️
- **Header Text**: Info title (e.g., "Delivery Information")
- **Body**: Information text
- **Button**: [OK] or [Dismiss]

---

## 5. Accessibility Guidelines

### Touch Targets
- **Minimum Size**: 44×44px (iOS) or 48×48px (Material Design)
- **Minimum Spacing**: 8px between touch targets
- **Buttons**: Always full-size, never rely on small icons
- **Checkboxes/Radios**: Increase tap area with padding

### Color Contrast
- **Text on Background**: Minimum 4.5:1 ratio (WCAG AA)
- **UI Components**: Minimum 3:1 ratio
- **Verification**: Use Contrast Ratio Checker tool
- **Never Use Color Alone**: Always pair color with icons/text/patterns

### Typography
- **Minimum Font Size**: 12px (on mobile), never smaller for body text
- **Line Height**: Minimum 1.5x font size
- **Max Line Length**: 50-60 characters (mobile), 70-80 (tablet)
- **Font Weight**: Bold for emphasis, never rely on color alone

### Navigation
- **Back Button**: Always available (except home)
- **Consistent Placement**: Back button always top-left
- **Breadcrumb Trail**: Optional, for deep navigation paths
- **Clear Labels**: Button text should describe action (not "OK", but "Confirm Payment")

### Screen Reader Support
- **Image Alt Text**: Every product image has alt text (e.g., "Onion - 1kg")
- **Form Labels**: Every input has associated label (not placeholder only)
- **Button Text**: Descriptive, not "Click here"
- **Announcement**: Announce dynamic content changes (toast notifications, status updates)
- **Focus Indicators**: Visible focus ring (minimum 2px, contrasting color)
- **Semantic HTML/Widgets**: Use proper Flutter Widgets (AppBar, FloatingActionButton, etc.)

### Landscape & Tablet Layout
- **Responsive Design**: 
  - Mobile (<600px): 1 column, full-width cards
  - Tablet (600-1200px): 2 columns, wider cards
  - Desktop (>1200px): 3 columns (web view only)
- **Orientation Change**: Smooth transition, no data loss
- **Keyboard Navigation**: Full tab order on web/tablet

### Motion & Animation
- **Reduce Motion**: Respect `prefers-reduced-motion` system preference
- **Duration**: 200-300ms for most animations (not instant, not sluggish)
- **No Flashing**: Nothing flashes > 3 times per second (photosensitivity)
- **Focus Animation**: Subtle, don't distract from content

---

## 6. Dark Mode (Future, v1.1+)

### Color Adjustments
- **Background**: `#121212` (very dark, not pure black)
- **Text Primary**: `#FFFFFF`
- **Text Secondary**: `#B0B0B0`
- **Brand Color**: `#4EDD89` (brighter green for contrast)
- **Cards**: `#1E1E1E` (slightly lighter than background)
- **Border**: `#303030` (darker, more visible on dark background)

### Image Adjustments
- **Product Images**: Slight border or shadow for definition
- **Backgrounds**: No harsh contrast

### Implementation
- Use Flutter `ThemeData.dark()` as base
- Override only custom colors
- Test for accessibility (color contrast)

---

## 7. Responsive Breakpoints

| Device Type | Width | Layout | Columns |
|-------------|-------|--------|---------|
| **Phone** | <600px | Single column, full-width | 1 |
| **Tablet** | 600-1200px | Two column, side-by-side | 2 |
| **Desktop** (web) | >1200px | Three column (future) | 3 |

### Adaptive Layout
- **Button Width**: Full-width on phone, auto on tablet+
- **Card Width**: Full-width on phone, fixed 300px on tablet+
- **Spacing**: 8px on phone, 16px on tablet+
- **Font Sizes**: Same across devices (no scaling)

---

## 8. Motion & Animations

### Transition Durations
- **Quick State Change** (e.g., button hover): 150ms
- **Navigation** (screen transition): 300ms
- **Expanded Content** (accordion, expand detail): 250ms

### Easing Curves
- **Standard**: `Cubic(0.4, 0.0, 0.2, 1.0)` (Material standard)
- **Accelerate**: `Cubic(0.4, 0.0, 1.0, 1.0)` (exit)
- **Decelerate**: `Cubic(0.0, 0.0, 0.2, 1.0)` (entry)

### Specific Animations
- **Add to Cart**: Button bounce (10% scale up, 200ms)
- **Quantity Change**: Smooth fade in/out of new quantity
- **Checkout Transitions**: Slide in from right (300ms)
- **Payment Success**: Confetti animation (Lottie, 2s)
- **Order Delivered**: Checkmark animation (Lottie, 1.5s)

### No Animations
- **Circular Spinners**: Never use (use skeleton loaders instead)
- **Auto-playing Videos**: Only on user tap
- **Parallax Scrolling**: Optional, only on certain screens

---

## 9. Component State Chart

### Button States
| State | Background | Text | Border | Cursor |
|-------|------------|------|--------|--------|
| Enabled | Brand Green | White | None | Pointer |
| Pressed | Dark Green | White | None | Pointer |
| Disabled | Grey | Grey | None | Not-allowed |
| Loading | Brand Green | (Hidden) | None | Wait |

### Input States
| State | Border | Border Color | Background |
|-------|--------|--------------|------------|
| Unfocused | 1px | Border Grey | White |
| Focused | 2px | Brand Green | White |
| Filled | 1px | Border Grey | White |
| Error | 2px | Danger Red | Light Red |
| Disabled | 1px | Border Grey | Light Grey |

### Card States
| State | Background | Shadow | Opacity |
|-------|------------|--------|---------|
| Default | White | Light | 100% |
| Hover | Light Grey | Medium | 100% |
| Out-of-Stock | White | Light | 50% |
| Selected | White | Strong | 100% |

---

## 10. Icon Library

### Icons Used (Material Design Icons, via `flutter_vector_icons`)
- **Navigation**: `home`, `shopping_cart`, `account_circle`, `menu`, `arrow_back`
- **Action**: `add`, `remove`, `edit`, `delete`, `share`, `search`, `filter`
- **Status**: `check`, `close`, `warning`, `info`, `error`, `check_circle`
- **Commerce**: `shopping_bag`, `local_shipping`, `payment`, `receipt`, `local_offer`
- **Media**: `image`, `camera`, `mic`, `camera_alt`
- **Communication**: `phone`, `sms`, `email`, `whatsapp` (via custom)
- **Social**: `star`, `favorite`, `thumb_up`

**Icon Sizes**:
- Small: 16px (decorative)
- Medium: 24px (standard)
- Large: 32px (header icons)
- XL: 48px (button icons)

---

## 11. Implementation Checklist

### Before Building
- [ ] Export color palette to Flutter Color constants
- [ ] Import Roboto font from Google Fonts
- [ ] Create TextStyle definitions for each typography size
- [ ] Build custom Button widgets (Primary, Secondary, Text)
- [ ] Build custom Card widgets
- [ ] Build custom Input field widgets
- [ ] Test colors in both light and dark modes
- [ ] Test all touch targets are ≥44px
- [ ] Verify accessibility (contrast, labels, focus indicators)
- [ ] Test on multiple screen sizes (phone, tablet)

### During Development
- [ ] Use design system components, never hardcode styles
- [ ] Use spacing scale (8px grid), not arbitrary values
- [ ] Verify keyboard navigation works (web)
- [ ] Test screen reader (mobile accessibility)
- [ ] Check animations don't exceed 300ms (or respect `prefers-reduced-motion`)
- [ ] Test dark mode (future; ensure contrast)

### Before Launch
- [ ] Accessibility audit (WCAG AA compliance)
- [ ] Contrast ratio verification tool
- [ ] Screen reader testing (iOS VoiceOver, Android TalkBack)
- [ ] Touch target size verification
- [ ] Multi-device testing (phone 4.5", 5", 6"; tablet 7", 10")
- [ ] Orientation change testing
- [ ] Performance check (animation smoothness, no jank)

---

## 12. Design Tokens (Dart/Flutter Export)

```dart
// colors.dart
const fufajiGreen = Color(0xFF2ECC71);
const fufajiDark = Color(0xFF1A1A1A);
const fufajiLight = Color(0xFFF5F5F5);
const successGreen = Color(0xFF27AE60);
const warningOrange = Color(0xFFF39C12);
const dangerRed = Color(0xFFE74C3C);
const infoBlue = Color(0xFF3498DB);

// typography.dart
const TextStyle h1 = TextStyle(fontSize: 24, fontWeight: FontWeight.w700);
const TextStyle h2 = TextStyle(fontSize: 20, fontWeight: FontWeight.w700);
const TextStyle body = TextStyle(fontSize: 14, fontWeight: FontWeight.w400);
const TextStyle label = TextStyle(fontSize: 14, fontWeight: FontWeight.w600);

// spacing.dart
const double xs = 8;
const double sm = 12;
const double md = 16;
const double lg = 20;
const double xl = 24;
const double xxl = 32;

// borders.dart
const double cornerRadius = 8;
const double cornerRadiusLarge = 12;
```

---

## End of Design System

This system is the foundation for all visual implementation. All Flutter UI code must reference these tokens, ensuring consistency and accessibility.
