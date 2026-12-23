import type { LucideIcon } from 'lucide-react'
import {
  AlarmClock as LAlarm,
  Archive as LArchive,
  RotateCw as LArrowClockwise,
  RotateCcw as LArrowCounterClockwise,
  SkipForward as LArrowLineRight,
  ArrowUpToLine as LArrowLineUp,
  ArrowRight as LArrowRight,
  RefreshCw as LArrowsClockwise,
  Maximize2 as LArrowsOut,
  ExternalLink as LArrowSquareOut,
  MoveVertical as LArrowsVertical,
  AtSign as LAt,
  Dumbbell as LBarbell,
  Bell as LBell,
  Book as LBook,
  Bookmark as LBookmark,
  BookOpen as LBookOpen,
  BookMarked as LBooks,
  Brain as LBrain,
  Cake as LCake,
  Calendar as LCalendarBlank,
  CalendarCheck as LCalendarCheck,
  CalendarClock as LCalendarDot,
  CalendarPlus as LCalendarPlus,
  CalendarX as LCalendarX,
  Camera as LCamera,
  ChevronsDown as LCaretDoubleDown,
  ChevronsUp as LCaretDoubleUp,
  ChevronDown as LCaretDown,
  ChevronLeft as LCaretLeft,
  ChevronRight as LCaretRight,
  ChevronUp as LCaretUp,
  ChartColumn as LChartBar,
  ChartNoAxesColumn as LChartBars,
  ChartPie as LChartPie,
  MessageSquarePlus as LChatCenteredDots,
  Check as LCheck,
  CircleCheck as LCheckCircle,
  SquareCheck as LCheckSquare,
  Circle as LCircle,
  LoaderCircle as LCircleNotch,
  ClipboardCheck as LClipboardText,
  Clock as LClock,
  History as LClockCounterClockwise,
  Cloud as LCloud,
  CloudDownload as LCloudArrowDown,
  CloudUpload as LCloudArrowUp,
  CloudCheck as LCloudCheck,
  CloudFog as LCloudFog,
  CloudLightning as LCloudLightning,
  CloudRain as LCloudRain,
  CloudOff as LCloudSlash,
  CloudSnow as LCloudSnow,
  CloudSun as LCloudSun,
  CloudAlert as LCloudWarning,
  Code as LCode,
  Columns2 as LColumns,
  Command as LCommand,
  Compass as LCompass,
  Crosshair as LCrosshair,
  Database as LDatabase,
  GripVertical as LDotsSixVertical,
  Ellipsis as LDotsThree,
  Download as LDownload,
  Droplet as LDrop,
  Mail as LEnvelope,
  Eye as LEye,
  EyeOff as LEyeSlash,
  Settings2 as LFadersHorizontal,
  FileText as LFileText,
  Flag as LFlag,
  Flame as LFlame,
  Flower2 as LFlower,
  FolderOpen as LFolderOpen,
  Footprints as LFootprints,
  Utensils as LForkKnife,
  ListFilter as LFunnel,
  Gauge as LGauge,
  Cog as LGear,
  GitBranch as LGitBranch,
  GraduationCap as LGraduationCap,
  Grid3x3 as LGridFour,
  HandMetal as LHandFist,
  HardDrive as LHardDrive,
  Hash as LHash,
  Heart as LHeart,
  HeartPulse as LHeartbeat,
  Hourglass as LHourglass,
  Image as LImage,
  Info as LInfo,
  Keyboard as LKeyboard,
  LifeBuoy as LLifebuoy,
  Lightbulb as LLightbulb,
  Zap as LLightning,
  Link2 as LLink,
  Menu as LList,
  List as LListBullets,
  ListChecks as LListChecks,
  ListOrdered as LListNumbers,
  Lock as LLock,
  Search as LMagnifyingGlass,
  MapPin as LMapPin,
  Award as LMedal,
  Mic as LMicrophone,
  MicOff as LMicrophoneSlash,
  Minus as LMinus,
  Moon as LMoon,
  MoonStar as LMoonStars,
  StickyNote as LNote,
  NotebookPen as LNotePencil,
  Palette as LPalette,
  Pause as LPause,
  Pencil as LPencilSimple,
  PersonStanding as LPerson,
  Activity as LPersonSimpleRun,
  PiggyBank as LPiggyBank,
  Play as LPlay,
  CirclePlay as LPlayCircle,
  Plus as LPlus,
  CirclePlus as LPlusCircle,
  Pin as LPushPin,
  Ban as LProhibit,
  CircleQuestionMark as LQuestion,
  CircleDot as LRadioButton,
  Scale as LScales,
  Share2 as LShareNetwork,
  Shield as LShield,
  ShieldCheck as LShieldCheck,
  ShieldPlus as LShieldPlus,
  ShieldAlert as LShieldWarning,
  PanelLeft as LSidebar,
  PanelLeftClose as LSidebarSimple,
  LogIn as LSignIn,
  LogOut as LSignOut,
  SlidersHorizontal as LSlidersHorizontal,
  Smile as LSmiley,
  Angry as LSmileyAngry,
  Laugh as LSmileyLaugh,
  Meh as LSmileyMeh,
  Frown as LSmileySad,
  Sparkles as LSparkle,
  Square as LSquare,
  LayoutGrid as LSquaresFour,
  Layers as LStack,
  Star as LStar,
  Sun as LSun,
  Sunrise as LSunHorizon,
  Swords as LSword,
  Target as LTarget,
  Thermometer as LThermometer,
  Timer as LTimer,
  Trash2 as LTrash,
  TrendingDown as LTrendDown,
  TrendingUp as LTrendUp,
  Trophy as LTrophy,
  Upload as LUpload,
  UserRound as LUser,
  CircleUserRound as LUserCircle,
  UserPlus as LUserPlus,
  Users as LUsers,
  Video as LVideo,
  TriangleAlert as LWarning,
  Wind as LWind,
  X as LX,
  CircleX as LXCircle,
} from 'lucide-react'

/**
 * ICON REGISTRY · the app's icon vocabulary, and the only module that imports
 * an icon library.
 *
 * One outline set (sub-screen review, "Icons", 2026-12-22): Lucide, drawn on a
 * 24 grid with round ends. The stroke is 2 units, which is 1.7px at the 20px
 * the review asks for. Until 2026-12-22 these were Phosphor glyphs rebuilt
 * from `@phosphor-icons/react`, mixed with Lucide-shaped ones in the mockups;
 * the review asked for one set, and Phosphor is gone.
 *
 * The export NAMES are still Phosphor's (`CaretDown`, `MagnifyingGlass`),
 * so 200 call sites did not change. The Lucide glyph each one draws is on its
 * own line below. To add an icon: one import alias and one export line.
 *
 * Render through `<Icon as={…} />` — never `<Sun />` directly. The wrapper owns
 * size and the active state; a raw glyph bypasses both.
 */
export type Icon = (props: {
  size?: string | number
  weight?: 'regular' | 'duotone'
  className?: string
  style?: React.CSSProperties
  'aria-hidden'?: boolean
  'aria-label'?: string
  children?: React.ReactNode
}) => React.ReactElement

// `duotone` is the active state (`Icon`'s `active`). Lucide has no duotone, so
// active is a heavier line rather than a filled shape.
function glyph(L: LucideIcon): Icon {
  // A plain function, not Lucide's forwardRef object: `CollapsibleSection`
  // tells an icon from a ReactNode by `typeof === 'function'`.
  return function Glyph({ size = '1em', weight = 'regular', ...rest }) {
    return <L size={size} strokeWidth={weight === 'duotone' ? 2.5 : 2} {...rest} />
  }
}

export const Alarm = /* @__PURE__ */ glyph(LAlarm) // AlarmClock
export const Archive = /* @__PURE__ */ glyph(LArchive)
export const ArrowClockwise = /* @__PURE__ */ glyph(LArrowClockwise) // RotateCw
export const ArrowCounterClockwise = /* @__PURE__ */ glyph(LArrowCounterClockwise) // RotateCcw
export const ArrowLineRight = /* @__PURE__ */ glyph(LArrowLineRight) // SkipForward
export const ArrowLineUp = /* @__PURE__ */ glyph(LArrowLineUp) // ArrowUpToLine
export const ArrowRight = /* @__PURE__ */ glyph(LArrowRight)
export const ArrowsClockwise = /* @__PURE__ */ glyph(LArrowsClockwise) // RefreshCw
export const ArrowsOut = /* @__PURE__ */ glyph(LArrowsOut) // Maximize2
export const ArrowSquareOut = /* @__PURE__ */ glyph(LArrowSquareOut) // ExternalLink
export const ArrowsVertical = /* @__PURE__ */ glyph(LArrowsVertical) // MoveVertical
export const At = /* @__PURE__ */ glyph(LAt) // AtSign
export const Barbell = /* @__PURE__ */ glyph(LBarbell) // Dumbbell
export const Bell = /* @__PURE__ */ glyph(LBell)
export const Book = /* @__PURE__ */ glyph(LBook)
export const Bookmark = /* @__PURE__ */ glyph(LBookmark)
export const BookOpen = /* @__PURE__ */ glyph(LBookOpen)
export const Books = /* @__PURE__ */ glyph(LBooks) // BookMarked
export const Brain = /* @__PURE__ */ glyph(LBrain)
export const Cake = /* @__PURE__ */ glyph(LCake)
export const CalendarBlank = /* @__PURE__ */ glyph(LCalendarBlank) // Calendar
export const CalendarCheck = /* @__PURE__ */ glyph(LCalendarCheck)
export const CalendarDot = /* @__PURE__ */ glyph(LCalendarDot) // CalendarClock
export const CalendarPlus = /* @__PURE__ */ glyph(LCalendarPlus)
export const CalendarX = /* @__PURE__ */ glyph(LCalendarX)
export const Camera = /* @__PURE__ */ glyph(LCamera)
export const CaretDoubleDown = /* @__PURE__ */ glyph(LCaretDoubleDown) // ChevronsDown
export const CaretDoubleUp = /* @__PURE__ */ glyph(LCaretDoubleUp) // ChevronsUp
export const CaretDown = /* @__PURE__ */ glyph(LCaretDown) // ChevronDown
export const CaretLeft = /* @__PURE__ */ glyph(LCaretLeft) // ChevronLeft
export const CaretRight = /* @__PURE__ */ glyph(LCaretRight) // ChevronRight
export const CaretUp = /* @__PURE__ */ glyph(LCaretUp) // ChevronUp
export const ChartBar = /* @__PURE__ */ glyph(LChartBar) // ChartColumn
export const ChartBars = /* @__PURE__ */ glyph(LChartBars) // ChartNoAxesColumn
export const ChartPie = /* @__PURE__ */ glyph(LChartPie)
export const ChatCenteredDots = /* @__PURE__ */ glyph(LChatCenteredDots) // MessageSquarePlus
export const Check = /* @__PURE__ */ glyph(LCheck)
export const CheckCircle = /* @__PURE__ */ glyph(LCheckCircle) // CircleCheck
export const CheckSquare = /* @__PURE__ */ glyph(LCheckSquare) // SquareCheck
export const Circle = /* @__PURE__ */ glyph(LCircle)
export const CircleNotch = /* @__PURE__ */ glyph(LCircleNotch) // LoaderCircle
export const ClipboardText = /* @__PURE__ */ glyph(LClipboardText) // ClipboardCheck
export const Clock = /* @__PURE__ */ glyph(LClock)
export const ClockCounterClockwise = /* @__PURE__ */ glyph(LClockCounterClockwise) // History
export const Cloud = /* @__PURE__ */ glyph(LCloud)
export const CloudArrowDown = /* @__PURE__ */ glyph(LCloudArrowDown) // CloudDownload
export const CloudArrowUp = /* @__PURE__ */ glyph(LCloudArrowUp) // CloudUpload
export const CloudCheck = /* @__PURE__ */ glyph(LCloudCheck)
export const CloudFog = /* @__PURE__ */ glyph(LCloudFog)
export const CloudLightning = /* @__PURE__ */ glyph(LCloudLightning)
export const CloudRain = /* @__PURE__ */ glyph(LCloudRain)
export const CloudSlash = /* @__PURE__ */ glyph(LCloudSlash) // CloudOff
export const CloudSnow = /* @__PURE__ */ glyph(LCloudSnow)
export const CloudSun = /* @__PURE__ */ glyph(LCloudSun)
export const CloudWarning = /* @__PURE__ */ glyph(LCloudWarning) // CloudAlert
export const Code = /* @__PURE__ */ glyph(LCode)
export const Columns = /* @__PURE__ */ glyph(LColumns) // Columns2
export const Command = /* @__PURE__ */ glyph(LCommand)
export const Compass = /* @__PURE__ */ glyph(LCompass)
export const Crosshair = /* @__PURE__ */ glyph(LCrosshair)
export const Database = /* @__PURE__ */ glyph(LDatabase)
export const DotsSixVertical = /* @__PURE__ */ glyph(LDotsSixVertical) // GripVertical
export const DotsThree = /* @__PURE__ */ glyph(LDotsThree) // Ellipsis
export const Download = /* @__PURE__ */ glyph(LDownload)
export const Drop = /* @__PURE__ */ glyph(LDrop) // Droplet
export const Envelope = /* @__PURE__ */ glyph(LEnvelope) // Mail
export const Eye = /* @__PURE__ */ glyph(LEye)
export const EyeSlash = /* @__PURE__ */ glyph(LEyeSlash) // EyeOff
export const FadersHorizontal = /* @__PURE__ */ glyph(LFadersHorizontal) // Settings2
export const FileText = /* @__PURE__ */ glyph(LFileText)
export const Flag = /* @__PURE__ */ glyph(LFlag)
export const Flame = /* @__PURE__ */ glyph(LFlame)
export const Flower = /* @__PURE__ */ glyph(LFlower) // Flower2
export const FolderOpen = /* @__PURE__ */ glyph(LFolderOpen)
export const Footprints = /* @__PURE__ */ glyph(LFootprints)
export const ForkKnife = /* @__PURE__ */ glyph(LForkKnife) // Utensils
export const Funnel = /* @__PURE__ */ glyph(LFunnel) // ListFilter
export const Gauge = /* @__PURE__ */ glyph(LGauge)
export const Gear = /* @__PURE__ */ glyph(LGear) // Cog
export const GitBranch = /* @__PURE__ */ glyph(LGitBranch)
export const GraduationCap = /* @__PURE__ */ glyph(LGraduationCap)
export const GridFour = /* @__PURE__ */ glyph(LGridFour) // Grid3x3
export const HandFist = /* @__PURE__ */ glyph(LHandFist) // HandMetal
export const HardDrive = /* @__PURE__ */ glyph(LHardDrive)
export const Hash = /* @__PURE__ */ glyph(LHash)
export const Heart = /* @__PURE__ */ glyph(LHeart)
export const Heartbeat = /* @__PURE__ */ glyph(LHeartbeat) // HeartPulse
export const Hourglass = /* @__PURE__ */ glyph(LHourglass)
export const Image = /* @__PURE__ */ glyph(LImage)
export const Info = /* @__PURE__ */ glyph(LInfo)
export const Keyboard = /* @__PURE__ */ glyph(LKeyboard)
export const Lifebuoy = /* @__PURE__ */ glyph(LLifebuoy) // LifeBuoy
export const Lightbulb = /* @__PURE__ */ glyph(LLightbulb)
export const Lightning = /* @__PURE__ */ glyph(LLightning) // Zap
export const Link = /* @__PURE__ */ glyph(LLink) // Link2
export const List = /* @__PURE__ */ glyph(LList) // Menu
export const ListBullets = /* @__PURE__ */ glyph(LListBullets) // List
export const ListChecks = /* @__PURE__ */ glyph(LListChecks)
export const ListNumbers = /* @__PURE__ */ glyph(LListNumbers) // ListOrdered
export const Lock = /* @__PURE__ */ glyph(LLock)
export const MagnifyingGlass = /* @__PURE__ */ glyph(LMagnifyingGlass) // Search
export const MapPin = /* @__PURE__ */ glyph(LMapPin)
export const Medal = /* @__PURE__ */ glyph(LMedal) // Award
export const Microphone = /* @__PURE__ */ glyph(LMicrophone) // Mic
export const MicrophoneSlash = /* @__PURE__ */ glyph(LMicrophoneSlash) // MicOff
export const Minus = /* @__PURE__ */ glyph(LMinus)
export const Moon = /* @__PURE__ */ glyph(LMoon)
export const MoonStars = /* @__PURE__ */ glyph(LMoonStars) // MoonStar
export const Note = /* @__PURE__ */ glyph(LNote) // StickyNote
export const NotePencil = /* @__PURE__ */ glyph(LNotePencil) // NotebookPen
export const Palette = /* @__PURE__ */ glyph(LPalette)
export const Pause = /* @__PURE__ */ glyph(LPause)
export const PencilSimple = /* @__PURE__ */ glyph(LPencilSimple) // Pencil
export const Person = /* @__PURE__ */ glyph(LPerson) // PersonStanding
export const PersonSimpleRun = /* @__PURE__ */ glyph(LPersonSimpleRun) // Activity
export const PiggyBank = /* @__PURE__ */ glyph(LPiggyBank)
export const Play = /* @__PURE__ */ glyph(LPlay)
export const PlayCircle = /* @__PURE__ */ glyph(LPlayCircle) // CirclePlay
export const Plus = /* @__PURE__ */ glyph(LPlus)
export const PlusCircle = /* @__PURE__ */ glyph(LPlusCircle) // CirclePlus
export const PushPin = /* @__PURE__ */ glyph(LPushPin) // Pin
export const Prohibit = /* @__PURE__ */ glyph(LProhibit) // Ban
export const Question = /* @__PURE__ */ glyph(LQuestion) // CircleQuestionMark
export const RadioButton = /* @__PURE__ */ glyph(LRadioButton) // CircleDot
export const Scales = /* @__PURE__ */ glyph(LScales) // Scale
export const ShareNetwork = /* @__PURE__ */ glyph(LShareNetwork) // Share2
export const Shield = /* @__PURE__ */ glyph(LShield)
export const ShieldCheck = /* @__PURE__ */ glyph(LShieldCheck)
export const ShieldPlus = /* @__PURE__ */ glyph(LShieldPlus)
export const ShieldWarning = /* @__PURE__ */ glyph(LShieldWarning) // ShieldAlert
export const Sidebar = /* @__PURE__ */ glyph(LSidebar) // PanelLeft
export const SidebarSimple = /* @__PURE__ */ glyph(LSidebarSimple) // PanelLeftClose
export const SignIn = /* @__PURE__ */ glyph(LSignIn) // LogIn
export const SignOut = /* @__PURE__ */ glyph(LSignOut) // LogOut
export const SlidersHorizontal = /* @__PURE__ */ glyph(LSlidersHorizontal)
export const Smiley = /* @__PURE__ */ glyph(LSmiley) // Smile
export const SmileyAngry = /* @__PURE__ */ glyph(LSmileyAngry) // Angry
export const SmileyLaugh = /* @__PURE__ */ glyph(LSmileyLaugh) // Laugh
export const SmileyMeh = /* @__PURE__ */ glyph(LSmileyMeh) // Meh
export const SmileySad = /* @__PURE__ */ glyph(LSmileySad) // Frown
export const Sparkle = /* @__PURE__ */ glyph(LSparkle) // Sparkles
export const Square = /* @__PURE__ */ glyph(LSquare)
export const SquaresFour = /* @__PURE__ */ glyph(LSquaresFour) // LayoutGrid
export const Stack = /* @__PURE__ */ glyph(LStack) // Layers
export const Star = /* @__PURE__ */ glyph(LStar)
export const Sun = /* @__PURE__ */ glyph(LSun)
export const SunHorizon = /* @__PURE__ */ glyph(LSunHorizon) // Sunrise
export const Sword = /* @__PURE__ */ glyph(LSword) // Swords
export const Target = /* @__PURE__ */ glyph(LTarget)
export const Thermometer = /* @__PURE__ */ glyph(LThermometer)
export const Timer = /* @__PURE__ */ glyph(LTimer)
export const Trash = /* @__PURE__ */ glyph(LTrash) // Trash2
export const TrendDown = /* @__PURE__ */ glyph(LTrendDown) // TrendingDown
export const TrendUp = /* @__PURE__ */ glyph(LTrendUp) // TrendingUp
export const Trophy = /* @__PURE__ */ glyph(LTrophy)
export const Upload = /* @__PURE__ */ glyph(LUpload)
export const User = /* @__PURE__ */ glyph(LUser) // UserRound
export const UserCircle = /* @__PURE__ */ glyph(LUserCircle) // CircleUserRound
export const UserPlus = /* @__PURE__ */ glyph(LUserPlus)
export const Users = /* @__PURE__ */ glyph(LUsers)
export const Video = /* @__PURE__ */ glyph(LVideo)
export const Warning = /* @__PURE__ */ glyph(LWarning) // TriangleAlert
export const Wind = /* @__PURE__ */ glyph(LWind)
export const X = /* @__PURE__ */ glyph(LX)
export const XCircle = /* @__PURE__ */ glyph(LXCircle) // CircleX
