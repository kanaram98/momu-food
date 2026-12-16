import { registerRootComponent } from 'expo';
// First: Android may start the app in the background just to run the location task.
import './src/background';
import App from './App';

registerRootComponent(App);
