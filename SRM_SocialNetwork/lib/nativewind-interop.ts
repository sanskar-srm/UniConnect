import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * Third-party components NativeWind does not know about: map `className` to `style` so they
 * can be styled like core components. Imported once, from the root layout.
 */
cssInterop(SafeAreaView, { className: 'style' });
