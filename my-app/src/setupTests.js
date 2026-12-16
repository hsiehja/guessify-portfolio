import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

// Browser features that jsdom does not provide
Object.assign(global, { TextDecoder, TextEncoder });
