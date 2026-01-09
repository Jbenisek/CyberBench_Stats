/**
 * CyberBench Stats - Stats & Achievements Plugin for Blockbench
 * Track your Blockbench journey with statistics and unlock achievements!
 *
 * @author CyberAxe
 * @version 1.0.3
 */

(function() {
    'use strict';

    // ============================================================
    // CONSTANTS & CONFIGURATION
    // ============================================================

    const PLUGIN_ID = 'cyber_stats';
    const PLUGIN_VERSION = '1.0.3';
    const STORAGE_KEY = 'cyber_stats_data';
    const ACHIEVEMENTS_KEY = 'cyber_stats_achievements';

    // Timing constants
    const TIME_TRACKING_INTERVAL = 10000; // 10 seconds
    const IDLE_THRESHOLD = 5 * 60 * 1000; // 5 minutes
    const SAVE_DEBOUNCE = 5000; // 5 seconds
    const ACHIEVEMENT_CHECK_THROTTLE = 1000; // 1 second

    // Achievement tier colors
    const TIER_COLORS = {
        bronze: '#cd7f32',
        silver: '#c0c0c0',
        gold: '#ffd700',
        platinum: '#e5e4e2'
    };

    // ============================================================
    // DATA SCHEMAS
    // ============================================================

    const DEFAULT_STATS = {
        version: PLUGIN_VERSION,

        // Time tracking (milliseconds)
        time: {
            total: 0,
            modeling: 0,
            texturing: 0,
            animating: 0,
            display: 0,
            byFormat: {}
        },

        // Element counts
        elements: {
            cubesCreated: 0,
            meshesCreated: 0,
            groupsCreated: 0,
            texturesCreated: 0,
            animationsCreated: 0,
            keyframesCreated: 0,
            locatorsCreated: 0
        },

        // Tool usage counts
        tools: {
            move_tool: 0,
            resize_tool: 0,
            rotate_tool: 0,
            pivot_tool: 0,
            vertex_snap_tool: 0,
            knife_tool: 0,
            seam_tool: 0,
            brush_tool: 0,
            fill_tool: 0,
            eraser: 0,
            color_picker: 0,
            copy_brush: 0,
            draw_shape_tool: 0,
            gradient_tool: 0,
            pan_tool: 0
        },

        // Format usage
        formats: {},

        // Actions
        actions: {
            undos: 0,
            redos: 0,
            saves: 0,
            exports: 0,
            imports: 0,
            projectsCreated: 0,
            projectsOpened: 0
        },

        // Activity calendar (GitHub-style)
        activity: {},

        // Session tracking
        sessions: {
            totalCount: 0,
            longestSession: 0,
            currentSessionStart: null
        },

        // Feature flags for special achievements
        features: {}
    };

    const DEFAULT_ACHIEVEMENTS = {
        version: PLUGIN_VERSION,
        unlocked: {},
        progress: {},
        stats: {
            totalUnlocked: 0,
            totalAvailable: 100
        }
    };

    // ============================================================
    // STATE VARIABLES
    // ============================================================

    let stats = null;
    let achievements = null;
    let statsPanel = null;
    let pluginCSS = null;
    let eventListeners = [];
    let timeTrackingInterval = null;
    let saveTimeout = null;
    let lastAchievementCheck = 0;
    let lastActivityTime = Date.now();
    let isWindowFocused = true;
    let isDocumentVisible = true;
    let soundsEnabled = true;

    // UI references
    let openStatsAction = null;
    let exportAction = null;
    let importAction = null;
    let aboutAction = null;

    // ============================================================
    // UTILITY FUNCTIONS
    // ============================================================

    function throttle(func, limit) {
        let inThrottle;
        return function(...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }

    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    function formatTime(ms) {
        if (ms < 1000) return '0m';
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        }
        return `${minutes}m`;
    }

    function formatNumber(num) {
        return num.toLocaleString();
    }

    function getDateKey(date = new Date()) {
        return date.toISOString().split('T')[0];
    }

    function deepMerge(target, source) {
        const result = { ...target };
        for (const key in source) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = deepMerge(result[key] || {}, source[key]);
            } else if (source[key] !== undefined) {
                result[key] = source[key];
            }
        }
        return result;
    }

    // ============================================================
    // DATA PERSISTENCE
    // ============================================================

    const DataPersistence = {
        load() {
            try {
                const statsData = localStorage.getItem(STORAGE_KEY);
                const achievementsData = localStorage.getItem(ACHIEVEMENTS_KEY);

                stats = statsData ? deepMerge(DEFAULT_STATS, JSON.parse(statsData)) : { ...DEFAULT_STATS };
                achievements = achievementsData ? deepMerge(DEFAULT_ACHIEVEMENTS, JSON.parse(achievementsData)) : { ...DEFAULT_ACHIEVEMENTS };

                // Ensure all tool keys exist
                for (const tool in DEFAULT_STATS.tools) {
                    if (stats.tools[tool] === undefined) {
                        stats.tools[tool] = 0;
                    }
                }

                // Recalculate totalUnlocked to ensure consistency
                achievements.stats.totalUnlocked = Object.keys(achievements.unlocked).length;

                console.log('[CyberBench Stats] Data loaded successfully');
            } catch (e) {
                console.error('[CyberBench Stats] Error loading data:', e);
                stats = { ...DEFAULT_STATS };
                achievements = { ...DEFAULT_ACHIEVEMENTS };
            }
        },

        save: debounce(function() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
                localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(achievements));
            } catch (e) {
                console.error('[CyberBench Stats] Error saving data:', e);
            }
        }, SAVE_DEBOUNCE),

        saveImmediate() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
                localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(achievements));
            } catch (e) {
                console.error('[CyberBench Stats] Error saving data:', e);
            }
        },

        exportData() {
            const data = {
                version: PLUGIN_VERSION,
                exportedAt: new Date().toISOString(),
                stats: stats,
                achievements: achievements
            };

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `cyberbench_stats_${getDateKey()}.json`;
            a.click();
            URL.revokeObjectURL(url);

            Blockbench.showQuickMessage('Stats exported successfully!', 2000);
        },

        importData() {
            Blockbench.import({
                extensions: ['json'],
                type: 'CyberBench Stats Backup',
                readtype: 'text'
            }, (files) => {
                if (!files || !files[0]) return;

                try {
                    const data = JSON.parse(files[0].content);

                    if (!data.stats || !data.achievements) {
                        Blockbench.showQuickMessage('Invalid backup file', 2000);
                        return;
                    }

                    // Confirm import
                    Blockbench.showMessageBox({
                        title: 'Import Stats',
                        message: 'This will replace your current stats and achievements. Continue?',
                        buttons: ['Import', 'Cancel']
                    }, (result) => {
                        if (result === 0) {
                            stats = deepMerge(DEFAULT_STATS, data.stats);
                            achievements = deepMerge(DEFAULT_ACHIEVEMENTS, data.achievements);
                            DataPersistence.saveImmediate();
                            Blockbench.showQuickMessage('Stats imported successfully!', 2000);

                            // Update UI
                            if (statsPanel && statsPanel.vue) {
                                statsPanel.vue.$forceUpdate();
                            }
                        }
                    });
                } catch (e) {
                    console.error('[CyberBench Stats] Import error:', e);
                    Blockbench.showQuickMessage('Error importing backup file', 2000);
                }
            });
        },

        reset() {
            Blockbench.showMessageBox({
                title: 'Reset All Stats',
                message: 'This will permanently delete all your stats and achievements. This cannot be undone. Continue?',
                buttons: ['Reset Everything', 'Cancel']
            }, (result) => {
                if (result === 0) {
                    stats = { ...DEFAULT_STATS };
                    achievements = { ...DEFAULT_ACHIEVEMENTS };
                    DataPersistence.saveImmediate();
                    Blockbench.showQuickMessage('All stats have been reset', 2000);

                    if (statsPanel && statsPanel.vue) {
                        statsPanel.vue.$forceUpdate();
                    }
                }
            });
        }
    };

    // ============================================================
    // IDLE DETECTION
    // ============================================================

    const IdleDetector = {
        init() {
            // Mouse and keyboard activity
            document.addEventListener('mousemove', this.recordActivity, { passive: true });
            document.addEventListener('keydown', this.recordActivity, { passive: true });
            document.addEventListener('click', this.recordActivity, { passive: true });
            document.addEventListener('wheel', this.recordActivity, { passive: true });

            // Window focus
            window.addEventListener('focus', () => {
                isWindowFocused = true;
                this.recordActivity();
            });
            window.addEventListener('blur', () => {
                isWindowFocused = false;
            });

            // Document visibility
            document.addEventListener('visibilitychange', () => {
                isDocumentVisible = !document.hidden;
                if (isDocumentVisible) this.recordActivity();
            });
        },

        recordActivity() {
            lastActivityTime = Date.now();
        },

        isIdle() {
            if (!isWindowFocused || !isDocumentVisible) return true;
            return (Date.now() - lastActivityTime) > IDLE_THRESHOLD;
        },

        cleanup() {
            document.removeEventListener('mousemove', this.recordActivity);
            document.removeEventListener('keydown', this.recordActivity);
            document.removeEventListener('click', this.recordActivity);
            document.removeEventListener('wheel', this.recordActivity);
        }
    };

    // ============================================================
    // STATS TRACKER
    // ============================================================

    const StatsTracker = {
        init() {
            this.startSession();
            this.registerEventListeners();
            this.startTimeTracking();
        },

        startSession() {
            stats.sessions.totalCount++;
            stats.sessions.currentSessionStart = Date.now();
            lastActivityTime = Date.now();
        },

        registerEventListeners() {
            // Mode changes
            const modeListener = Blockbench.on('select_mode', (data) => {
                this.recordActivity();
            });
            eventListeners.push({ event: 'select_mode', listener: modeListener });

            // Format changes
            const formatListener = Blockbench.on('select_format', (data) => {
                if (data && data.format) {
                    const formatId = data.format.id || 'unknown';
                    if (!stats.formats[formatId]) {
                        stats.formats[formatId] = { created: 0, opened: 0, time: 0 };
                    }
                    stats.formats[formatId].opened++;
                    this.recordActivity();
                }
            });
            eventListeners.push({ event: 'select_format', listener: formatListener });

            // New project
            const newProjectListener = Blockbench.on('new_project', () => {
                stats.actions.projectsCreated++;
                if (Format && Format.id) {
                    if (!stats.formats[Format.id]) {
                        stats.formats[Format.id] = { created: 0, opened: 0, time: 0 };
                    }
                    stats.formats[Format.id].created++;
                }
                this.recordActivity();
                AchievementSystem.checkProgress();
            });
            eventListeners.push({ event: 'new_project', listener: newProjectListener });

            // Edit operations
            const editListener = Blockbench.on('finished_edit', (data) => {
                this.handleEdit(data);
            });
            eventListeners.push({ event: 'finished_edit', listener: editListener });

            // Undo/Redo
            const undoListener = Blockbench.on('undo', () => {
                stats.actions.undos++;
                this.recordActivity();
            });
            eventListeners.push({ event: 'undo', listener: undoListener });

            const redoListener = Blockbench.on('redo', () => {
                stats.actions.redos++;
                this.recordActivity();
            });
            eventListeners.push({ event: 'redo', listener: redoListener });

            // Texture editing
            const textureListener = Blockbench.on('edit_texture', () => {
                this.recordActivity();
            });
            eventListeners.push({ event: 'edit_texture', listener: textureListener });

            // Animation selection
            const animListener = Blockbench.on('select_animation', () => {
                this.recordActivity();
            });
            eventListeners.push({ event: 'select_animation', listener: animListener });

            // Hook tool selection
            this.hookToolUsage();
        },

        hookToolUsage() {
            // Store original select function
            if (typeof Tool !== 'undefined' && Tool.prototype && Tool.prototype.select) {
                const originalSelect = Tool.prototype.select;
                const tracker = this;

                Tool.prototype.select = function() {
                    tracker.recordToolUse(this.id);
                    return originalSelect.apply(this, arguments);
                };
            }
        },

        recordToolUse(toolId) {
            if (stats.tools[toolId] !== undefined) {
                stats.tools[toolId]++;
            } else {
                stats.tools[toolId] = 1;
            }
            this.recordActivity();
            AchievementSystem.checkProgressThrottled();
        },

        handleEdit(data) {
            this.recordActivity();

            if (!data || !data.aspects) return;

            const aspects = data.aspects;

            // Count element creations
            if (aspects.elements && Array.isArray(aspects.elements)) {
                aspects.elements.forEach(el => {
                    if (el && el.type) {
                        if (el.type === 'cube') stats.elements.cubesCreated++;
                        else if (el.type === 'mesh') stats.elements.meshesCreated++;
                        else if (el.type === 'locator') stats.elements.locatorsCreated++;
                    }
                });
            }

            if (aspects.group || aspects.groups) {
                const groups = aspects.groups || (aspects.group ? [aspects.group] : []);
                stats.elements.groupsCreated += groups.length;
            }

            if (aspects.textures && Array.isArray(aspects.textures)) {
                stats.elements.texturesCreated += aspects.textures.length;
            }

            if (aspects.animations && Array.isArray(aspects.animations)) {
                stats.elements.animationsCreated += aspects.animations.length;
            }

            if (aspects.keyframes && Array.isArray(aspects.keyframes)) {
                stats.elements.keyframesCreated += aspects.keyframes.length;
            }

            AchievementSystem.checkProgressThrottled();
            DataPersistence.save();
        },

        startTimeTracking() {
            timeTrackingInterval = setInterval(() => {
                if (!IdleDetector.isIdle()) {
                    this.updateTimeStats(TIME_TRACKING_INTERVAL);
                }
            }, TIME_TRACKING_INTERVAL);
        },

        updateTimeStats(deltaMs) {
            stats.time.total += deltaMs;

            // Track by current mode
            if (typeof Modes !== 'undefined' && Modes.selected) {
                const mode = Modes.selected.id;
                if (mode === 'edit') stats.time.modeling += deltaMs;
                else if (mode === 'paint') stats.time.texturing += deltaMs;
                else if (mode === 'animate') stats.time.animating += deltaMs;
                else if (mode === 'display') stats.time.display += deltaMs;
            }

            // Track by format
            if (typeof Format !== 'undefined' && Format && Format.id) {
                if (!stats.time.byFormat[Format.id]) {
                    stats.time.byFormat[Format.id] = 0;
                }
                stats.time.byFormat[Format.id] += deltaMs;
            }

            // Update activity calendar
            this.updateActivityCalendar();

            // Check time-based achievements
            AchievementSystem.checkProgressThrottled();

            DataPersistence.save();
        },

        updateActivityCalendar() {
            const today = getDateKey();
            if (!stats.activity[today]) {
                stats.activity[today] = { activeMinutes: 0, edits: 0 };
            }
            stats.activity[today].activeMinutes += TIME_TRACKING_INTERVAL / 60000;
        },

        recordActivity() {
            lastActivityTime = Date.now();

            const today = getDateKey();
            if (!stats.activity[today]) {
                stats.activity[today] = { activeMinutes: 0, edits: 0 };
            }
            stats.activity[today].edits++;
        },

        cleanup() {
            // Save final session stats
            if (stats.sessions.currentSessionStart) {
                const sessionDuration = Date.now() - stats.sessions.currentSessionStart;
                if (sessionDuration > stats.sessions.longestSession) {
                    stats.sessions.longestSession = sessionDuration;
                }
            }

            // Clear interval
            if (timeTrackingInterval) {
                clearInterval(timeTrackingInterval);
                timeTrackingInterval = null;
            }

            // Remove event listeners
            eventListeners.forEach(({ event, listener }) => {
                if (listener && listener.delete) {
                    listener.delete();
                }
            });
            eventListeners = [];
        }
    };

    // ============================================================
    // ACHIEVEMENT DEFINITIONS
    // ============================================================

    const ACHIEVEMENTS = [
        // ==================== GETTING STARTED (10) ====================
        {
            id: 'first_steps',
            name: 'First Steps',
            description: 'Open Blockbench for the first time with this plugin',
            icon: 'flag',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'sessions.totalCount', target: 1 }
        },
        {
            id: 'first_cube',
            name: 'Building Blocks',
            description: 'Create your first cube',
            icon: 'check_box_outline_blank',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.cubesCreated', target: 1 }
        },
        {
            id: 'first_texture',
            name: 'Splash of Color',
            description: 'Create or import your first texture',
            icon: 'image',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.texturesCreated', target: 1 }
        },
        {
            id: 'first_animation',
            name: 'Bringing Life',
            description: 'Create your first animation',
            icon: 'movie',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.animationsCreated', target: 1 }
        },
        {
            id: 'first_group',
            name: 'Getting Organized',
            description: 'Create your first group/bone',
            icon: 'folder',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.groupsCreated', target: 1 }
        },
        {
            id: 'first_mesh',
            name: 'Beyond Cubes',
            description: 'Create your first mesh',
            icon: 'hexagon',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.meshesCreated', target: 1 }
        },
        {
            id: 'undo_user',
            name: 'Mistake Corrector',
            description: 'Use undo 100 times',
            icon: 'undo',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'actions.undos', target: 100 }
        },
        {
            id: 'session_five',
            name: 'Coming Back',
            description: 'Start 5 sessions in Blockbench',
            icon: 'replay',
            category: 'getting_started',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'sessions.totalCount', target: 5 }
        },
        {
            id: 'session_twenty',
            name: 'Regular User',
            description: 'Start 20 sessions in Blockbench',
            icon: 'event_repeat',
            category: 'getting_started',
            tier: 'silver',
            requirement: { type: 'count', stat: 'sessions.totalCount', target: 20 }
        },
        {
            id: 'quick_learner',
            name: 'Quick Learner',
            description: 'Unlock 10 achievements',
            icon: 'school',
            category: 'getting_started',
            tier: 'silver',
            requirement: { type: 'achievements', target: 10 }
        },

        // ==================== CUBE MASTERY (10) ====================
        {
            id: 'cube_apprentice',
            name: 'Cube Apprentice',
            description: 'Create 100 cubes',
            icon: 'view_in_ar',
            category: 'cubes',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.cubesCreated', target: 100 }
        },
        {
            id: 'cube_journeyman',
            name: 'Cube Journeyman',
            description: 'Create 500 cubes',
            icon: 'view_in_ar',
            category: 'cubes',
            tier: 'silver',
            requirement: { type: 'count', stat: 'elements.cubesCreated', target: 500 }
        },
        {
            id: 'cube_master',
            name: 'Cube Master',
            description: 'Create 1,000 cubes',
            icon: 'view_in_ar',
            category: 'cubes',
            tier: 'gold',
            requirement: { type: 'count', stat: 'elements.cubesCreated', target: 1000 }
        },
        {
            id: 'cube_grandmaster',
            name: 'Cube Grandmaster',
            description: 'Create 5,000 cubes',
            icon: 'view_in_ar',
            category: 'cubes',
            tier: 'platinum',
            requirement: { type: 'count', stat: 'elements.cubesCreated', target: 5000 }
        },
        {
            id: 'mesh_beginner',
            name: 'Mesh Beginner',
            description: 'Create 10 meshes',
            icon: 'hexagon',
            category: 'cubes',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.meshesCreated', target: 10 }
        },
        {
            id: 'mesh_sculptor',
            name: 'Mesh Sculptor',
            description: 'Create 100 meshes',
            icon: 'hexagon',
            category: 'cubes',
            tier: 'silver',
            requirement: { type: 'count', stat: 'elements.meshesCreated', target: 100 }
        },
        {
            id: 'mesh_artist',
            name: 'Mesh Artist',
            description: 'Create 500 meshes',
            icon: 'hexagon',
            category: 'cubes',
            tier: 'gold',
            requirement: { type: 'count', stat: 'elements.meshesCreated', target: 500 }
        },
        {
            id: 'bone_collector',
            name: 'Bone Collector',
            description: 'Create 100 groups/bones',
            icon: 'account_tree',
            category: 'cubes',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.groupsCreated', target: 100 }
        },
        {
            id: 'skeleton_builder',
            name: 'Skeleton Builder',
            description: 'Create 500 groups/bones',
            icon: 'account_tree',
            category: 'cubes',
            tier: 'silver',
            requirement: { type: 'count', stat: 'elements.groupsCreated', target: 500 }
        },
        {
            id: 'locator_user',
            name: 'Locator Expert',
            description: 'Create 20 locators',
            icon: 'location_on',
            category: 'cubes',
            tier: 'silver',
            requirement: { type: 'count', stat: 'elements.locatorsCreated', target: 20 }
        },

        // ==================== TIME INVESTED (10) ====================
        {
            id: 'hour_one',
            name: 'Getting Comfortable',
            description: 'Spend 1 hour in Blockbench',
            icon: 'schedule',
            category: 'time',
            tier: 'bronze',
            requirement: { type: 'time', stat: 'time.total', target: 3600000 }
        },
        {
            id: 'hour_five',
            name: 'Dedicated Beginner',
            description: 'Spend 5 hours in Blockbench',
            icon: 'schedule',
            category: 'time',
            tier: 'bronze',
            requirement: { type: 'time', stat: 'time.total', target: 18000000 }
        },
        {
            id: 'hour_ten',
            name: 'Time Flies',
            description: 'Spend 10 hours in Blockbench',
            icon: 'schedule',
            category: 'time',
            tier: 'silver',
            requirement: { type: 'time', stat: 'time.total', target: 36000000 }
        },
        {
            id: 'hour_fifty',
            name: 'Dedicated Creator',
            description: 'Spend 50 hours in Blockbench',
            icon: 'schedule',
            category: 'time',
            tier: 'gold',
            requirement: { type: 'time', stat: 'time.total', target: 180000000 }
        },
        {
            id: 'hour_hundred',
            name: 'Blockbench Veteran',
            description: 'Spend 100 hours in Blockbench',
            icon: 'schedule',
            category: 'time',
            tier: 'platinum',
            requirement: { type: 'time', stat: 'time.total', target: 360000000 }
        },
        {
            id: 'modeling_focused',
            name: 'Modeling Focused',
            description: 'Spend 10 hours in Edit mode',
            icon: 'build',
            category: 'time',
            tier: 'silver',
            requirement: { type: 'time', stat: 'time.modeling', target: 36000000 }
        },
        {
            id: 'painter_focused',
            name: 'Painter Focused',
            description: 'Spend 10 hours in Paint mode',
            icon: 'brush',
            category: 'time',
            tier: 'silver',
            requirement: { type: 'time', stat: 'time.texturing', target: 36000000 }
        },
        {
            id: 'animator_focused',
            name: 'Animator Focused',
            description: 'Spend 10 hours in Animate mode',
            icon: 'animation',
            category: 'time',
            tier: 'silver',
            requirement: { type: 'time', stat: 'time.animating', target: 36000000 }
        },
        {
            id: 'marathon_session',
            name: 'Marathon Session',
            description: 'Have a single session lasting 4+ hours',
            icon: 'timer',
            category: 'time',
            tier: 'gold',
            requirement: { type: 'time', stat: 'sessions.longestSession', target: 14400000 }
        },
        {
            id: 'night_owl',
            name: 'Night Owl',
            description: 'Model between midnight and 4 AM',
            icon: 'dark_mode',
            category: 'time',
            tier: 'bronze',
            hidden: true,
            requirement: { type: 'condition', check: () => {
                const hour = new Date().getHours();
                return hour >= 0 && hour < 4;
            }}
        },

        // ==================== TOOL USAGE (10) ====================
        {
            id: 'move_master',
            name: 'Move Master',
            description: 'Use the move tool 500 times',
            icon: 'open_with',
            category: 'tools',
            tier: 'silver',
            requirement: { type: 'count', stat: 'tools.move_tool', target: 500 }
        },
        {
            id: 'resize_expert',
            name: 'Size Matters',
            description: 'Use the resize tool 500 times',
            icon: 'aspect_ratio',
            category: 'tools',
            tier: 'silver',
            requirement: { type: 'count', stat: 'tools.resize_tool', target: 500 }
        },
        {
            id: 'rotate_specialist',
            name: 'Spin Doctor',
            description: 'Use the rotate tool 500 times',
            icon: 'rotate_right',
            category: 'tools',
            tier: 'silver',
            requirement: { type: 'count', stat: 'tools.rotate_tool', target: 500 }
        },
        {
            id: 'pivot_pro',
            name: 'Pivot Pro',
            description: 'Use the pivot tool 100 times',
            icon: 'control_camera',
            category: 'tools',
            tier: 'silver',
            requirement: { type: 'count', stat: 'tools.pivot_tool', target: 100 }
        },
        {
            id: 'knife_wielder',
            name: 'Knife Wielder',
            description: 'Use the knife tool 50 times',
            icon: 'content_cut',
            category: 'tools',
            tier: 'silver',
            requirement: { type: 'count', stat: 'tools.knife_tool', target: 50 }
        },
        {
            id: 'brush_artist',
            name: 'Brush Artist',
            description: 'Use the brush tool 1,000 times',
            icon: 'brush',
            category: 'tools',
            tier: 'gold',
            requirement: { type: 'count', stat: 'tools.brush_tool', target: 1000 }
        },
        {
            id: 'fill_master',
            name: 'Fill Master',
            description: 'Use the fill tool 200 times',
            icon: 'format_color_fill',
            category: 'tools',
            tier: 'silver',
            requirement: { type: 'count', stat: 'tools.fill_tool', target: 200 }
        },
        {
            id: 'color_sampler',
            name: 'Color Thief',
            description: 'Use the color picker 100 times',
            icon: 'colorize',
            category: 'tools',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'tools.color_picker', target: 100 }
        },
        {
            id: 'shape_drawer',
            name: 'Shape Shifter',
            description: 'Use the draw shape tool 100 times',
            icon: 'crop_square',
            category: 'tools',
            tier: 'silver',
            requirement: { type: 'count', stat: 'tools.draw_shape_tool', target: 100 }
        },
        {
            id: 'tool_explorer',
            name: 'Tool Explorer',
            description: 'Use 10 different tools',
            icon: 'handyman',
            category: 'tools',
            tier: 'bronze',
            requirement: { type: 'condition', check: () => {
                let count = 0;
                for (const tool in stats.tools) {
                    if (stats.tools[tool] > 0) count++;
                }
                return count >= 10;
            }}
        },

        // ==================== MINECRAFT BEDROCK (10) ====================
        {
            id: 'bedrock_beginner',
            name: 'Bedrock Beginner',
            description: 'Create your first Bedrock entity model',
            icon: 'icon-format_bedrock',
            category: 'bedrock',
            tier: 'bronze',
            requirement: { type: 'format', format: 'bedrock', stat: 'created', target: 1 }
        },
        {
            id: 'bedrock_creator',
            name: 'Bedrock Creator',
            description: 'Create 10 Bedrock entity models',
            icon: 'icon-format_bedrock',
            category: 'bedrock',
            tier: 'silver',
            requirement: { type: 'format', format: 'bedrock', stat: 'created', target: 10 }
        },
        {
            id: 'bedrock_master',
            name: 'Bedrock Master',
            description: 'Create 50 Bedrock entity models',
            icon: 'icon-format_bedrock',
            category: 'bedrock',
            tier: 'gold',
            requirement: { type: 'format', format: 'bedrock', stat: 'created', target: 50 }
        },
        {
            id: 'bedrock_legend',
            name: 'Bedrock Legend',
            description: 'Create 100 Bedrock entity models',
            icon: 'icon-format_bedrock',
            category: 'bedrock',
            tier: 'platinum',
            requirement: { type: 'format', format: 'bedrock', stat: 'created', target: 100 }
        },
        {
            id: 'bedrock_block_builder',
            name: 'Block Builder',
            description: 'Create 10 Bedrock block models',
            icon: 'icon-format_bedrock_block',
            category: 'bedrock',
            tier: 'silver',
            requirement: { type: 'format', format: 'bedrock_block', stat: 'created', target: 10 }
        },
        {
            id: 'bedrock_time_1h',
            name: 'Bedrock Hour',
            description: 'Spend 1 hour working on Bedrock models',
            icon: 'schedule',
            category: 'bedrock',
            tier: 'bronze',
            requirement: { type: 'formatTime', format: 'bedrock', target: 3600000 }
        },
        {
            id: 'bedrock_time_10h',
            name: 'Bedrock Specialist',
            description: 'Spend 10 hours working on Bedrock models',
            icon: 'schedule',
            category: 'bedrock',
            tier: 'gold',
            requirement: { type: 'formatTime', format: 'bedrock', target: 36000000 }
        },
        {
            id: 'bedrock_old_user',
            name: 'Legacy Support',
            description: 'Work with Bedrock Legacy format',
            icon: 'history',
            category: 'bedrock',
            tier: 'bronze',
            hidden: true,
            requirement: { type: 'format', format: 'bedrock_old', stat: 'opened', target: 1 }
        },
        {
            id: 'bedrock_item_creator',
            name: 'Item Designer',
            description: 'Create 5 Bedrock item models',
            icon: 'inventory_2',
            category: 'bedrock',
            tier: 'silver',
            requirement: { type: 'format', format: 'bedrock_item', stat: 'created', target: 5 }
        },
        {
            id: 'bedrock_all_formats',
            name: 'Bedrock Completionist',
            description: 'Use all Bedrock format types',
            icon: 'done_all',
            category: 'bedrock',
            tier: 'gold',
            requirement: { type: 'condition', check: () => {
                const bedrockFormats = ['bedrock', 'bedrock_block'];
                return bedrockFormats.every(f => stats.formats[f] && stats.formats[f].created > 0);
            }}
        },

        // ==================== MINECRAFT JAVA (10) ====================
        {
            id: 'java_beginner',
            name: 'Java Beginner',
            description: 'Create your first Java block model',
            icon: 'icon-format_block',
            category: 'java',
            tier: 'bronze',
            requirement: { type: 'format', format: 'java_block', stat: 'created', target: 1 }
        },
        {
            id: 'java_creator',
            name: 'Java Creator',
            description: 'Create 10 Java block models',
            icon: 'icon-format_block',
            category: 'java',
            tier: 'silver',
            requirement: { type: 'format', format: 'java_block', stat: 'created', target: 10 }
        },
        {
            id: 'java_master',
            name: 'Java Master',
            description: 'Create 50 Java block models',
            icon: 'icon-format_block',
            category: 'java',
            tier: 'gold',
            requirement: { type: 'format', format: 'java_block', stat: 'created', target: 50 }
        },
        {
            id: 'java_legend',
            name: 'Java Legend',
            description: 'Create 100 Java block models',
            icon: 'icon-format_block',
            category: 'java',
            tier: 'platinum',
            requirement: { type: 'format', format: 'java_block', stat: 'created', target: 100 }
        },
        {
            id: 'modded_entity_creator',
            name: 'Modded Entity Creator',
            description: 'Create 10 modded entity models',
            icon: 'icon-format_java',
            category: 'java',
            tier: 'silver',
            requirement: { type: 'format', format: 'modded_entity', stat: 'created', target: 10 }
        },
        {
            id: 'optifine_jem_user',
            name: 'OptiFine Enthusiast',
            description: 'Create 5 OptiFine JEM models',
            icon: 'icon-format_optifine',
            category: 'java',
            tier: 'silver',
            requirement: { type: 'format', format: 'optifine_entity', stat: 'created', target: 5 }
        },
        {
            id: 'java_time_1h',
            name: 'Java Hour',
            description: 'Spend 1 hour on Java models',
            icon: 'schedule',
            category: 'java',
            tier: 'bronze',
            requirement: { type: 'formatTime', format: 'java_block', target: 3600000 }
        },
        {
            id: 'java_time_10h',
            name: 'Java Specialist',
            description: 'Spend 10 hours on Java models',
            icon: 'schedule',
            category: 'java',
            tier: 'gold',
            requirement: { type: 'formatTime', format: 'java_block', target: 36000000 }
        },
        {
            id: 'display_mode_user',
            name: 'Display Expert',
            description: 'Spend 1 hour in display mode',
            icon: 'visibility',
            category: 'java',
            tier: 'silver',
            requirement: { type: 'time', stat: 'time.display', target: 3600000 }
        },
        {
            id: 'java_all_formats',
            name: 'Java Completionist',
            description: 'Use Java block and modded entity formats',
            icon: 'done_all',
            category: 'java',
            tier: 'gold',
            requirement: { type: 'condition', check: () => {
                return stats.formats['java_block']?.created > 0 && stats.formats['modded_entity']?.created > 0;
            }}
        },

        // ==================== HYTALE (10) ====================
        {
            id: 'hytale_beginner',
            name: 'Hytale Beginner',
            description: 'Create your first Hytale model',
            icon: 'icon-format_hytale',
            category: 'hytale',
            tier: 'bronze',
            requirement: { type: 'condition', check: () => {
                const hytaleFormats = Object.keys(stats.formats).filter(f => f.includes('hytale'));
                return hytaleFormats.some(f => stats.formats[f]?.created > 0);
            }}
        },
        {
            id: 'hytale_creator',
            name: 'Hytale Creator',
            description: 'Create 10 Hytale models',
            icon: 'icon-format_hytale',
            category: 'hytale',
            tier: 'silver',
            requirement: { type: 'condition', check: () => {
                const hytaleFormats = Object.keys(stats.formats).filter(f => f.includes('hytale'));
                const total = hytaleFormats.reduce((sum, f) => sum + (stats.formats[f]?.created || 0), 0);
                return total >= 10;
            }}
        },
        {
            id: 'hytale_master',
            name: 'Hytale Master',
            description: 'Create 50 Hytale models',
            icon: 'icon-format_hytale',
            category: 'hytale',
            tier: 'gold',
            requirement: { type: 'condition', check: () => {
                const hytaleFormats = Object.keys(stats.formats).filter(f => f.includes('hytale'));
                const total = hytaleFormats.reduce((sum, f) => sum + (stats.formats[f]?.created || 0), 0);
                return total >= 50;
            }}
        },
        {
            id: 'hytale_legend',
            name: 'Hytale Legend',
            description: 'Create 100 Hytale models',
            icon: 'icon-format_hytale',
            category: 'hytale',
            tier: 'platinum',
            requirement: { type: 'condition', check: () => {
                const hytaleFormats = Object.keys(stats.formats).filter(f => f.includes('hytale'));
                const total = hytaleFormats.reduce((sum, f) => sum + (stats.formats[f]?.created || 0), 0);
                return total >= 100;
            }}
        },
        {
            id: 'hytale_creature',
            name: 'Creature Creator',
            description: 'Create 5 Hytale creature models',
            icon: 'pets',
            category: 'hytale',
            tier: 'silver',
            requirement: { type: 'format', format: 'hytale_creature', stat: 'created', target: 5 }
        },
        {
            id: 'hytale_block',
            name: 'Hytale Block Builder',
            description: 'Create 5 Hytale block models',
            icon: 'view_in_ar',
            category: 'hytale',
            tier: 'silver',
            requirement: { type: 'format', format: 'hytale_block', stat: 'created', target: 5 }
        },
        {
            id: 'hytale_item',
            name: 'Hytale Item Designer',
            description: 'Create 5 Hytale item models',
            icon: 'inventory_2',
            category: 'hytale',
            tier: 'silver',
            requirement: { type: 'format', format: 'hytale_item', stat: 'created', target: 5 }
        },
        {
            id: 'hytale_time_1h',
            name: 'Hytale Hour',
            description: 'Spend 1 hour on Hytale models',
            icon: 'schedule',
            category: 'hytale',
            tier: 'bronze',
            requirement: { type: 'condition', check: () => {
                const hytaleFormats = Object.keys(stats.time.byFormat).filter(f => f.includes('hytale'));
                const total = hytaleFormats.reduce((sum, f) => sum + (stats.time.byFormat[f] || 0), 0);
                return total >= 3600000;
            }}
        },
        {
            id: 'hytale_time_10h',
            name: 'Hytale Specialist',
            description: 'Spend 10 hours on Hytale models',
            icon: 'schedule',
            category: 'hytale',
            tier: 'gold',
            requirement: { type: 'condition', check: () => {
                const hytaleFormats = Object.keys(stats.time.byFormat).filter(f => f.includes('hytale'));
                const total = hytaleFormats.reduce((sum, f) => sum + (stats.time.byFormat[f] || 0), 0);
                return total >= 36000000;
            }}
        },
        {
            id: 'hytale_all_formats',
            name: 'Hytale Completionist',
            description: 'Use all available Hytale format types',
            icon: 'done_all',
            category: 'hytale',
            tier: 'gold',
            requirement: { type: 'condition', check: () => {
                const hytaleFormats = Object.keys(stats.formats).filter(f => f.includes('hytale'));
                return hytaleFormats.length >= 2 && hytaleFormats.every(f => stats.formats[f]?.created > 0);
            }}
        },

        // ==================== ANIMATION (10) ====================
        {
            id: 'first_keyframe',
            name: 'First Frame',
            description: 'Create your first keyframe',
            icon: 'key',
            category: 'animation',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.keyframesCreated', target: 1 }
        },
        {
            id: 'keyframe_apprentice',
            name: 'Keyframe Apprentice',
            description: 'Create 100 keyframes',
            icon: 'key',
            category: 'animation',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.keyframesCreated', target: 100 }
        },
        {
            id: 'keyframe_master',
            name: 'Keyframe Master',
            description: 'Create 1,000 keyframes',
            icon: 'key',
            category: 'animation',
            tier: 'silver',
            requirement: { type: 'count', stat: 'elements.keyframesCreated', target: 1000 }
        },
        {
            id: 'keyframe_grandmaster',
            name: 'Keyframe Grandmaster',
            description: 'Create 10,000 keyframes',
            icon: 'key',
            category: 'animation',
            tier: 'gold',
            requirement: { type: 'count', stat: 'elements.keyframesCreated', target: 10000 }
        },
        {
            id: 'animation_creator',
            name: 'Animation Creator',
            description: 'Create 10 animations',
            icon: 'movie',
            category: 'animation',
            tier: 'silver',
            requirement: { type: 'count', stat: 'elements.animationsCreated', target: 10 }
        },
        {
            id: 'animation_master',
            name: 'Animation Master',
            description: 'Create 50 animations',
            icon: 'movie',
            category: 'animation',
            tier: 'gold',
            requirement: { type: 'count', stat: 'elements.animationsCreated', target: 50 }
        },
        {
            id: 'animation_legend',
            name: 'Animation Legend',
            description: 'Create 100 animations',
            icon: 'movie',
            category: 'animation',
            tier: 'platinum',
            requirement: { type: 'count', stat: 'elements.animationsCreated', target: 100 }
        },
        {
            id: 'timeline_warrior',
            name: 'Timeline Warrior',
            description: 'Spend 5 hours in animation mode',
            icon: 'animation',
            category: 'animation',
            tier: 'silver',
            requirement: { type: 'time', stat: 'time.animating', target: 18000000 }
        },
        {
            id: 'timeline_master',
            name: 'Timeline Master',
            description: 'Spend 20 hours in animation mode',
            icon: 'animation',
            category: 'animation',
            tier: 'gold',
            requirement: { type: 'time', stat: 'time.animating', target: 72000000 }
        },
        {
            id: 'animation_veteran',
            name: 'Animation Veteran',
            description: 'Create 200 animations',
            icon: 'military_tech',
            category: 'animation',
            tier: 'platinum',
            requirement: { type: 'count', stat: 'elements.animationsCreated', target: 200 }
        },

        // ==================== TEXTURING (10) ====================
        {
            id: 'texture_creator',
            name: 'Texture Creator',
            description: 'Create 10 textures',
            icon: 'image',
            category: 'texturing',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'elements.texturesCreated', target: 10 }
        },
        {
            id: 'texture_artist',
            name: 'Texture Artist',
            description: 'Create 50 textures',
            icon: 'image',
            category: 'texturing',
            tier: 'silver',
            requirement: { type: 'count', stat: 'elements.texturesCreated', target: 50 }
        },
        {
            id: 'texture_master',
            name: 'Texture Master',
            description: 'Create 100 textures',
            icon: 'image',
            category: 'texturing',
            tier: 'gold',
            requirement: { type: 'count', stat: 'elements.texturesCreated', target: 100 }
        },
        {
            id: 'paint_mode_user',
            name: 'Paint Mode User',
            description: 'Spend 1 hour in paint mode',
            icon: 'brush',
            category: 'texturing',
            tier: 'bronze',
            requirement: { type: 'time', stat: 'time.texturing', target: 3600000 }
        },
        {
            id: 'paint_mode_expert',
            name: 'Paint Mode Expert',
            description: 'Spend 5 hours in paint mode',
            icon: 'brush',
            category: 'texturing',
            tier: 'silver',
            requirement: { type: 'time', stat: 'time.texturing', target: 18000000 }
        },
        {
            id: 'paint_mode_master',
            name: 'Paint Mode Master',
            description: 'Spend 20 hours in paint mode',
            icon: 'brush',
            category: 'texturing',
            tier: 'gold',
            requirement: { type: 'time', stat: 'time.texturing', target: 72000000 }
        },
        {
            id: 'brush_beginner',
            name: 'Brush Beginner',
            description: 'Use the brush tool 100 times',
            icon: 'brush',
            category: 'texturing',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'tools.brush_tool', target: 100 }
        },
        {
            id: 'fill_beginner',
            name: 'Fill Beginner',
            description: 'Use the fill tool 50 times',
            icon: 'format_color_fill',
            category: 'texturing',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'tools.fill_tool', target: 50 }
        },
        {
            id: 'eraser_beginner',
            name: 'Eraser Beginner',
            description: 'Use the eraser 100 times',
            icon: 'auto_fix_high',
            category: 'texturing',
            tier: 'bronze',
            requirement: { type: 'count', stat: 'tools.eraser', target: 100 }
        },
        {
            id: 'texture_legend',
            name: 'Texture Legend',
            description: 'Create 200 textures',
            icon: 'image',
            category: 'texturing',
            tier: 'platinum',
            requirement: { type: 'count', stat: 'elements.texturesCreated', target: 200 }
        },

        // ==================== GENERIC/FREE (5) ====================
        {
            id: 'free_format_user',
            name: 'Free Spirit',
            description: 'Create a free format model',
            icon: 'all_inclusive',
            category: 'generic',
            tier: 'bronze',
            requirement: { type: 'format', format: 'free', stat: 'created', target: 1 }
        },
        {
            id: 'gltf_exporter',
            name: 'GLTF Exporter',
            description: 'Work with 5 GLTF/GLB models',
            icon: 'view_in_ar',
            category: 'generic',
            tier: 'silver',
            requirement: { type: 'format', format: 'gltf', stat: 'created', target: 5 }
        },
        {
            id: 'skin_creator',
            name: 'Skin Creator',
            description: 'Create 5 Minecraft skins',
            icon: 'person',
            category: 'generic',
            tier: 'silver',
            requirement: { type: 'format', format: 'skin', stat: 'created', target: 5 }
        },
        {
            id: 'format_explorer',
            name: 'Format Explorer',
            description: 'Use 5 different model formats',
            icon: 'explore',
            category: 'generic',
            tier: 'silver',
            requirement: { type: 'condition', check: () => {
                let count = 0;
                for (const format in stats.formats) {
                    if (stats.formats[format]?.created > 0) count++;
                }
                return count >= 5;
            }}
        },
        {
            id: 'multi_format_master',
            name: 'Multi-Format Master',
            description: 'Create 10+ models in 3+ different formats',
            icon: 'workspace_premium',
            category: 'generic',
            tier: 'gold',
            requirement: { type: 'condition', check: () => {
                let formatsWithTenPlus = 0;
                for (const format in stats.formats) {
                    if (stats.formats[format]?.created >= 10) formatsWithTenPlus++;
                }
                return formatsWithTenPlus >= 3;
            }}
        },

        // ==================== SECRET/HIDDEN (5) ====================
        {
            id: 'achievement_hunter',
            name: 'Achievement Hunter',
            description: 'Unlock 50 achievements',
            icon: 'emoji_events',
            category: 'secret',
            tier: 'gold',
            hidden: true,
            requirement: { type: 'achievements', target: 50 }
        },
        {
            id: 'completionist',
            name: 'Completionist',
            description: 'Unlock all achievements',
            icon: 'military_tech',
            category: 'secret',
            tier: 'platinum',
            hidden: true,
            requirement: { type: 'achievements', target: 99 }
        },
        {
            id: 'new_year_modeler',
            name: 'New Year Modeler',
            description: 'Model on New Year\'s Day',
            icon: 'celebration',
            category: 'secret',
            tier: 'bronze',
            hidden: true,
            requirement: { type: 'condition', check: () => {
                const now = new Date();
                return now.getMonth() === 0 && now.getDate() === 1;
            }}
        },
        {
            id: 'halloween_modeler',
            name: 'Spooky Modeler',
            description: 'Model on Halloween',
            icon: 'pets',
            category: 'secret',
            tier: 'bronze',
            hidden: true,
            requirement: { type: 'condition', check: () => {
                const now = new Date();
                return now.getMonth() === 9 && now.getDate() === 31;
            }}
        },
        {
            id: 'christmas_modeler',
            name: 'Holiday Spirit',
            description: 'Model on Christmas',
            icon: 'ac_unit',
            category: 'secret',
            tier: 'bronze',
            hidden: true,
            requirement: { type: 'condition', check: () => {
                const now = new Date();
                return now.getMonth() === 11 && now.getDate() === 25;
            }}
        }
    ];

    // Achievement categories
    const CATEGORIES = [
        { id: 'getting_started', name: 'Getting Started', icon: 'flag' },
        { id: 'cubes', name: 'Cube Mastery', icon: 'view_in_ar' },
        { id: 'time', name: 'Time Invested', icon: 'schedule' },
        { id: 'tools', name: 'Tool Usage', icon: 'handyman' },
        { id: 'bedrock', name: 'Minecraft Bedrock', icon: 'icon-format_bedrock' },
        { id: 'java', name: 'Minecraft Java', icon: 'icon-format_block' },
        { id: 'hytale', name: 'Hytale', icon: 'icon-format_hytale' },
        { id: 'animation', name: 'Animation', icon: 'movie' },
        { id: 'texturing', name: 'Texturing', icon: 'brush' },
        { id: 'generic', name: 'Generic', icon: 'all_inclusive' },
        { id: 'secret', name: 'Secret', icon: 'help' }
    ];

    // ============================================================
    // ACHIEVEMENT SYSTEM
    // ============================================================

    const AchievementSystem = {
        getStatValue(path) {
            return path.split('.').reduce((obj, key) => obj?.[key], stats) || 0;
        },

        calculateProgress(achievement) {
            const req = achievement.requirement;

            switch (req.type) {
                case 'count':
                case 'time':
                    return this.getStatValue(req.stat);

                case 'format':
                    const formatData = stats.formats[req.format];
                    return formatData ? (formatData[req.stat] || 0) : 0;

                case 'formatTime':
                    return stats.time.byFormat[req.format] || 0;

                case 'condition':
                    return req.check() ? 1 : 0;

                case 'achievements':
                    return achievements.stats.totalUnlocked;

                default:
                    return 0;
            }
        },

        getTarget(achievement) {
            return achievement.requirement.target || 1;
        },

        meetsRequirement(achievement) {
            const progress = this.calculateProgress(achievement);
            const target = this.getTarget(achievement);

            if (achievement.requirement.type === 'condition') {
                return progress === 1;
            }

            return progress >= target;
        },

        isUnlocked(id) {
            return !!achievements.unlocked[id];
        },

        unlock(achievement) {
            if (this.isUnlocked(achievement.id)) return;

            achievements.unlocked[achievement.id] = {
                unlockedAt: Date.now()
            };
            achievements.stats.totalUnlocked++;
            achievements.stats.lastUnlocked = achievement.id;
            achievements.stats.lastUnlockedAt = Date.now();

            DataPersistence.save();
            NotificationManager.showUnlock(achievement);
        },

        checkProgress() {
            const newUnlocks = [];

            for (const achievement of ACHIEVEMENTS) {
                if (this.isUnlocked(achievement.id)) continue;

                const progress = this.calculateProgress(achievement);
                achievements.progress[achievement.id] = progress;

                if (this.meetsRequirement(achievement)) {
                    this.unlock(achievement);
                    newUnlocks.push(achievement);
                }
            }

            return newUnlocks;
        },

        checkProgressThrottled: throttle(function() {
            AchievementSystem.checkProgress();
        }, ACHIEVEMENT_CHECK_THROTTLE),

        getProgressPercentage(achievement) {
            if (this.isUnlocked(achievement.id)) return 100;

            const progress = achievements.progress[achievement.id] || this.calculateProgress(achievement);
            const target = this.getTarget(achievement);

            return Math.min(100, Math.round((progress / target) * 100));
        },

        getByCategory(category) {
            return ACHIEVEMENTS.filter(a => a.category === category);
        },

        getUnlocked() {
            return ACHIEVEMENTS.filter(a => this.isUnlocked(a.id));
        },

        getAchievement(id) {
            return ACHIEVEMENTS.find(a => a.id === id);
        }
    };

    // ============================================================
    // NOTIFICATION MANAGER
    // ============================================================

    const NotificationManager = {
        queue: [],
        isShowing: false,

        showUnlock(achievement) {
            this.queue.push(achievement);

            if (!this.isShowing) {
                this.processQueue();
            }
        },

        processQueue() {
            if (this.queue.length === 0) {
                this.isShowing = false;
                return;
            }

            this.isShowing = true;
            const achievement = this.queue.shift();

            // Play sound
            if (soundsEnabled) {
                this.playUnlockSound(achievement.tier);
            }

            // Show toast
            Blockbench.showToastNotification({
                text: `Achievement Unlocked: ${achievement.name}`,
                icon: achievement.icon,
                expire: 5000,
                color: TIER_COLORS[achievement.tier],
                click: () => {
                    this.showDetails(achievement);
                    return true;
                }
            });

            // Process next after delay
            setTimeout(() => this.processQueue(), 5500);
        },

        playUnlockSound(tier) {
            try {
                const audioContext = new (window.AudioContext || window.webkitAudioContext)();
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();

                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);

                // Different sounds for different tiers
                const frequencies = {
                    bronze: [523, 659],      // C5, E5
                    silver: [659, 784, 880], // E5, G5, A5
                    gold: [784, 988, 1175],  // G5, B5, D6
                    platinum: [880, 1109, 1319, 1568] // A5, C#6, E6, G6
                };

                const freqs = frequencies[tier] || frequencies.bronze;
                let time = audioContext.currentTime;

                freqs.forEach((freq, i) => {
                    oscillator.frequency.setValueAtTime(freq, time + i * 0.15);
                });

                gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + freqs.length * 0.15 + 0.3);

                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + freqs.length * 0.15 + 0.5);
            } catch (e) {
                // Audio not supported
            }
        },

        showDetails(achievement) {
            const isUnlocked = AchievementSystem.isUnlocked(achievement.id);
            const progress = AchievementSystem.getProgressPercentage(achievement);
            const unlockData = achievements.unlocked[achievement.id];

            const dialogHTML = `
                <div style="text-align: center; padding: 20px;">
                    <div style="
                        width: 80px;
                        height: 80px;
                        border-radius: 50%;
                        background: ${isUnlocked ? TIER_COLORS[achievement.tier] : 'var(--color-back)'};
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        margin: 0 auto 16px;
                        border: 3px solid ${TIER_COLORS[achievement.tier]};
                    ">
                        <i class="material-icons" style="font-size: 40px; color: ${isUnlocked ? '#fff' : 'var(--color-subtle_text)'};">
                            ${achievement.hidden && !isUnlocked ? 'help' : achievement.icon}
                        </i>
                    </div>
                    <h2 style="margin: 0 0 8px; color: ${TIER_COLORS[achievement.tier]};">
                        ${achievement.hidden && !isUnlocked ? '???' : achievement.name}
                    </h2>
                    <p style="color: var(--color-subtle_text); margin: 0 0 16px; text-transform: capitalize;">
                        ${achievement.tier} Achievement
                    </p>
                    <p style="margin: 0 0 16px;">
                        ${achievement.hidden && !isUnlocked ? 'This is a hidden achievement. Keep exploring!' : achievement.description}
                    </p>
                    ${!isUnlocked ? `
                        <div style="background: var(--color-back); border-radius: 4px; height: 8px; overflow: hidden; margin-bottom: 8px;">
                            <div style="background: ${TIER_COLORS[achievement.tier]}; height: 100%; width: ${progress}%; transition: width 0.3s;"></div>
                        </div>
                        <p style="color: var(--color-subtle_text); font-size: 12px; margin: 0;">Progress: ${progress}%</p>
                    ` : `
                        <p style="color: var(--color-accent); font-size: 12px; margin: 0;">
                            Unlocked: ${new Date(unlockData.unlockedAt).toLocaleDateString()}
                        </p>
                    `}
                </div>
            `;

            new Dialog({
                id: 'cyber_stats_achievement_detail',
                title: isUnlocked ? 'Achievement Unlocked!' : 'Achievement',
                width: 350,
                lines: [dialogHTML],
                buttons: ['Close']
            }).show();
        }
    };

    // ============================================================
    // UI COMPONENTS
    // ============================================================

    function createStatsPanel() {
        statsPanel = new Panel('cyber_stats_panel', {
            id: 'cyber_stats_panel',
            name: 'CyberBench Stats',
            icon: 'emoji_events',
            condition: true,
            default_position: {
                slot: 'right_bar',
                float_position: [0, 0],
                float_size: [380, 500],
                height: 400
            },
            component: {
                data() {
                    return {
                        tab: 'stats',
                        expandedCategories: { getting_started: true },
                        categories: CATEGORIES,
                        refreshKey: 0
                    };
                },
                computed: {
                    stats() {
                        this.refreshKey;
                        return stats;
                    },
                    achievements() {
                        this.refreshKey;
                        return achievements;
                    },
                    unlockedCount() {
                        this.refreshKey;
                        return Object.keys(achievements.unlocked).length;
                    },
                    totalCount() {
                        return ACHIEVEMENTS.length;
                    }
                },
                methods: {
                    formatTime(ms) {
                        return formatTime(ms);
                    },
                    formatNumber(num) {
                        return formatNumber(num);
                    },
                    toggleCategory(id) {
                        this.$set(this.expandedCategories, id, !this.expandedCategories[id]);
                    },
                    getAchievements(categoryId) {
                        return AchievementSystem.getByCategory(categoryId);
                    },
                    isUnlocked(id) {
                        return AchievementSystem.isUnlocked(id);
                    },
                    getProgress(achievement) {
                        return AchievementSystem.getProgressPercentage(achievement);
                    },
                    getCategoryUnlocked(categoryId) {
                        return this.getAchievements(categoryId).filter(a => this.isUnlocked(a.id)).length;
                    },
                    getCategoryTotal(categoryId) {
                        return this.getAchievements(categoryId).length;
                    },
                    showAchievementDetails(achievement) {
                        NotificationManager.showDetails(achievement);
                    },
                    getTierColor(tier) {
                        return TIER_COLORS[tier];
                    },
                    getActivityLevel(dateKey) {
                        const activity = stats.activity[dateKey];
                        if (!activity) return 0;
                        const minutes = activity.activeMinutes;
                        if (minutes >= 120) return 4;
                        if (minutes >= 60) return 3;
                        if (minutes >= 30) return 2;
                        if (minutes > 0) return 1;
                        return 0;
                    },
                    getActivityData() {
                        const data = [];
                        const today = new Date();

                        // Get the start of the year or 52 weeks ago
                        for (let week = 51; week >= 0; week--) {
                            const weekData = [];
                            for (let day = 0; day < 7; day++) {
                                const date = new Date(today);
                                date.setDate(date.getDate() - (week * 7 + (6 - day)));
                                const dateKey = getDateKey(date);
                                weekData.push({
                                    date: dateKey,
                                    level: this.getActivityLevel(dateKey),
                                    activity: stats.activity[dateKey]
                                });
                            }
                            data.push(weekData);
                        }

                        return data;
                    },
                    getActivityTooltip(day) {
                        if (!day.activity) return `${day.date}: No activity`;
                        return `${day.date}: ${Math.round(day.activity.activeMinutes)} minutes, ${day.activity.edits} edits`;
                    },
                    exportStats() {
                        DataPersistence.exportData();
                    },
                    importStats() {
                        DataPersistence.importData();
                    },
                    resetStats() {
                        DataPersistence.reset();
                    },
                    refresh() {
                        this.refreshKey++;
                    }
                },
                mounted() {
                    // Refresh periodically
                    this._refreshInterval = setInterval(() => {
                        this.refresh();
                    }, 5000);
                },
                beforeDestroy() {
                    if (this._refreshInterval) {
                        clearInterval(this._refreshInterval);
                    }
                },
                template: `
                    <div class="cyber-stats-panel">
                        <!-- Tab Navigation -->
                        <div class="cyber-stats-tabs">
                            <button :class="{active: tab === 'stats'}" @click="tab = 'stats'">
                                <i class="material-icons">bar_chart</i>
                                <span>Stats</span>
                            </button>
                            <button :class="{active: tab === 'achievements'}" @click="tab = 'achievements'">
                                <i class="material-icons">emoji_events</i>
                                <span>Achievements</span>
                            </button>
                            <button :class="{active: tab === 'activity'}" @click="tab = 'activity'">
                                <i class="material-icons">calendar_month</i>
                                <span>Activity</span>
                            </button>
                        </div>

                        <!-- Stats Tab -->
                        <div v-if="tab === 'stats'" class="cyber-stats-content">
                            <div class="stat-section">
                                <h4><i class="material-icons">schedule</i> Time Spent</h4>
                                <div class="stat-row">
                                    <span>Total:</span>
                                    <span class="stat-value">{{ formatTime(stats.time.total) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Modeling:</span>
                                    <span class="stat-value">{{ formatTime(stats.time.modeling) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Texturing:</span>
                                    <span class="stat-value">{{ formatTime(stats.time.texturing) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Animating:</span>
                                    <span class="stat-value">{{ formatTime(stats.time.animating) }}</span>
                                </div>
                            </div>

                            <div class="stat-section">
                                <h4><i class="material-icons">view_in_ar</i> Elements Created</h4>
                                <div class="stat-row">
                                    <span>Cubes:</span>
                                    <span class="stat-value">{{ formatNumber(stats.elements.cubesCreated) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Meshes:</span>
                                    <span class="stat-value">{{ formatNumber(stats.elements.meshesCreated) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Groups:</span>
                                    <span class="stat-value">{{ formatNumber(stats.elements.groupsCreated) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Textures:</span>
                                    <span class="stat-value">{{ formatNumber(stats.elements.texturesCreated) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Animations:</span>
                                    <span class="stat-value">{{ formatNumber(stats.elements.animationsCreated) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Keyframes:</span>
                                    <span class="stat-value">{{ formatNumber(stats.elements.keyframesCreated) }}</span>
                                </div>
                            </div>

                            <div class="stat-section">
                                <h4><i class="material-icons">replay</i> Sessions</h4>
                                <div class="stat-row">
                                    <span>Total Sessions:</span>
                                    <span class="stat-value">{{ formatNumber(stats.sessions.totalCount) }}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Longest Session:</span>
                                    <span class="stat-value">{{ formatTime(stats.sessions.longestSession) }}</span>
                                </div>
                            </div>

                            <div class="stat-actions">
                                <button @click="exportStats" title="Export stats to file">
                                    <i class="material-icons">download</i> Export
                                </button>
                                <button @click="importStats" title="Import stats from file">
                                    <i class="material-icons">upload</i> Import
                                </button>
                                <button @click="resetStats" class="danger" title="Reset all stats">
                                    <i class="material-icons">delete</i> Reset
                                </button>
                            </div>
                        </div>

                        <!-- Achievements Tab -->
                        <div v-if="tab === 'achievements'" class="cyber-stats-content achievements-content">
                            <div class="achievement-summary">
                                <div class="achievement-progress-ring">
                                    <span>{{ unlockedCount }}/{{ totalCount }}</span>
                                </div>
                                <span>Achievements Unlocked</span>
                            </div>

                            <div class="achievement-categories">
                                <div v-for="category in categories" :key="category.id" class="category-section">
                                    <h4 @click="toggleCategory(category.id)" class="category-header">
                                        <span>
                                            <i :class="category.icon.startsWith('icon-') ? category.icon : 'material-icons'">
                                                {{ category.icon.startsWith('icon-') ? '' : category.icon }}
                                            </i>
                                            {{ category.name }}
                                        </span>
                                        <span class="category-progress">
                                            {{ getCategoryUnlocked(category.id) }}/{{ getCategoryTotal(category.id) }}
                                            <i class="material-icons expand-icon">{{ expandedCategories[category.id] ? 'expand_less' : 'expand_more' }}</i>
                                        </span>
                                    </h4>
                                    <div v-if="expandedCategories[category.id]" class="achievement-grid">
                                        <div v-for="achievement in getAchievements(category.id)"
                                             :key="achievement.id"
                                             :class="['achievement-tile', achievement.tier, {unlocked: isUnlocked(achievement.id), hidden: achievement.hidden && !isUnlocked(achievement.id)}]"
                                             @click="showAchievementDetails(achievement)"
                                             :title="achievement.hidden && !isUnlocked(achievement.id) ? '???' : achievement.name">
                                            <i :class="achievement.icon.startsWith('icon-') ? achievement.icon : 'material-icons'">
                                                {{ achievement.hidden && !isUnlocked(achievement.id) ? 'help' : (achievement.icon.startsWith('icon-') ? '' : achievement.icon) }}
                                            </i>
                                            <div class="progress-bar" v-if="!isUnlocked(achievement.id)">
                                                <div :style="{width: getProgress(achievement) + '%', background: getTierColor(achievement.tier)}"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Activity Tab -->
                        <div v-if="tab === 'activity'" class="cyber-stats-content activity-content">
                            <h4><i class="material-icons">calendar_month</i> Activity Calendar</h4>
                            <p class="activity-subtitle">Your Blockbench activity over the past year</p>

                            <div class="activity-graph">
                                <div class="activity-grid">
                                    <div v-for="(week, weekIndex) in getActivityData()" :key="weekIndex" class="activity-week">
                                        <div v-for="(day, dayIndex) in week"
                                             :key="dayIndex"
                                             :class="['activity-day', 'level-' + day.level]"
                                             :title="getActivityTooltip(day)">
                                        </div>
                                    </div>
                                </div>
                                <div class="activity-legend">
                                    <span>Less</span>
                                    <div class="legend-squares">
                                        <div class="activity-day level-0"></div>
                                        <div class="activity-day level-1"></div>
                                        <div class="activity-day level-2"></div>
                                        <div class="activity-day level-3"></div>
                                        <div class="activity-day level-4"></div>
                                    </div>
                                    <span>More</span>
                                </div>
                            </div>

                            <div class="activity-stats">
                                <div class="activity-stat">
                                    <span class="activity-stat-value">{{ Object.keys(stats.activity).length }}</span>
                                    <span class="activity-stat-label">Active Days</span>
                                </div>
                                <div class="activity-stat">
                                    <span class="activity-stat-value">{{ formatNumber(Object.values(stats.activity).reduce((sum, d) => sum + (d.edits || 0), 0)) }}</span>
                                    <span class="activity-stat-label">Total Edits</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `
            }
        });
    }

    function createActions() {
        // Open Stats Panel action
        openStatsAction = new Action('cyber_stats_open', {
            name: 'CyberBench Stats',
            icon: 'emoji_events',
            description: 'Open the Stats & Achievements panel',
            click: function() {
                if (statsPanel) {
                    statsPanel.isVisible = !statsPanel.isVisible;
                }
            }
        });

        // Export action
        exportAction = new Action('cyber_stats_export', {
            name: 'Export Stats',
            icon: 'download',
            description: 'Export your stats and achievements to a file',
            click: function() {
                DataPersistence.exportData();
            }
        });

        // Import action
        importAction = new Action('cyber_stats_import', {
            name: 'Import Stats',
            icon: 'upload',
            description: 'Import stats and achievements from a backup file',
            click: function() {
                DataPersistence.importData();
            }
        });

        // About action
        aboutAction = new Action('cyber_stats_about', {
            name: 'CyberBench Stats - About',
            icon: 'info',
            description: 'About CyberBench Stats plugin',
            click: function() {
                showAboutDialog();
            }
        });
        MenuBar.addAction(aboutAction, 'help.about_plugins');
    }

    function showAboutDialog() {
        new Dialog({
            id: 'cyber_stats_about_dialog',
            title: 'About CyberBench Stats',
            width: 450,
            lines: [
                '<div style="text-align: center; padding: 10px;">',
                '<h2 style="margin: 0;">🏆 CyberBench Stats</h2>',
                '<p style="color: #888; margin: 5px 0;">Version ' + PLUGIN_VERSION + '</p>',
                '<hr style="border-color: #444; margin: 15px 0;">',
                '<p><strong>Track your Blockbench journey with stats and achievements!</strong></p>',
                '<hr style="border-color: #444; margin: 15px 0;">',
                '<p style="text-align: left; font-size: 12px;"><strong>Features:</strong></p>',
                '<ul style="text-align: left; color: #aaa; font-size: 11px; margin: 5px 0 15px 20px; padding: 0;">',
                '<li>📊 Track time modeling, texturing, animating</li>',
                '<li>🎯 100 achievements across 11 categories</li>',
                '<li>📅 GitHub-style activity calendar</li>',
                '<li>🔊 Tier-based unlock sounds</li>',
                '<li>💾 Export/Import stats</li>',
                '</ul>',
                '<hr style="border-color: #444; margin: 15px 0;">',
                '<p style="margin: 5px 0;"><strong>Author:</strong> CyberAxe (OutLandishlyCrafted)</p>',
                '<p style="margin: 5px 0;"><a href="https://www.OutLandishlyCrafted.com" style="color: #3e90ff;">www.OutLandishlyCrafted.com</a></p>',
                '<hr style="border-color: #444; margin: 15px 0;">',
                '<p style="color: #666; font-size: 11px;">Made with 💥 by CyberAxe</p>',
                '</div>'
            ],
            buttons: ['Close']
        }).show();
    }

    function addCSS() {
        pluginCSS = Blockbench.addCSS(`
            /* CyberBench Stats Panel Styles */
            .cyber-stats-panel {
                padding: 8px;
                height: 100%;
                overflow-y: auto;
            }

            .cyber-stats-tabs {
                display: flex;
                gap: 4px;
                margin-bottom: 12px;
                border-bottom: 1px solid var(--color-border);
                padding-bottom: 8px;
            }

            .cyber-stats-tabs button {
                flex: 1;
                padding: 8px 4px;
                background: var(--color-button);
                border: none;
                border-radius: 4px;
                color: var(--color-text);
                cursor: pointer;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 2px;
                font-size: 11px;
                transition: background 0.2s;
            }

            .cyber-stats-tabs button:hover {
                background: var(--color-accent);
            }

            .cyber-stats-tabs button.active {
                background: var(--color-accent);
            }

            .cyber-stats-tabs button .material-icons {
                font-size: 18px;
            }

            .cyber-stats-content {
                padding: 4px;
            }

            .stat-section {
                margin-bottom: 16px;
                background: var(--color-back);
                border-radius: 6px;
                padding: 12px;
            }

            .stat-section h4 {
                margin: 0 0 10px 0;
                color: var(--color-accent);
                font-size: 12px;
                text-transform: uppercase;
                display: flex;
                align-items: center;
                gap: 6px;
            }

            .stat-section h4 .material-icons {
                font-size: 16px;
            }

            .stat-row {
                display: flex;
                justify-content: space-between;
                padding: 4px 0;
                font-size: 12px;
                border-bottom: 1px solid var(--color-border);
            }

            .stat-row:last-child {
                border-bottom: none;
            }

            .stat-value {
                font-weight: bold;
                color: var(--color-accent);
            }

            .stat-actions {
                display: flex;
                gap: 8px;
                margin-top: 16px;
            }

            .stat-actions button {
                flex: 1;
                padding: 8px;
                background: var(--color-button);
                border: none;
                border-radius: 4px;
                color: var(--color-text);
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                font-size: 11px;
                transition: background 0.2s;
            }

            .stat-actions button:hover {
                background: var(--color-accent);
            }

            .stat-actions button.danger:hover {
                background: var(--color-close);
            }

            .stat-actions button .material-icons {
                font-size: 16px;
            }

            /* Achievement Styles */
            .achievement-summary {
                text-align: center;
                padding: 16px;
                background: var(--color-back);
                border-radius: 8px;
                margin-bottom: 12px;
            }

            .achievement-progress-ring {
                width: 80px;
                height: 80px;
                border-radius: 50%;
                border: 4px solid var(--color-accent);
                display: flex;
                align-items: center;
                justify-content: center;
                margin: 0 auto 8px;
                font-size: 18px;
                font-weight: bold;
                background: var(--color-dark);
            }

            .category-section {
                margin-bottom: 8px;
            }

            .category-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                cursor: pointer;
                padding: 10px 12px;
                background: var(--color-back);
                border-radius: 6px;
                margin: 0;
                font-size: 12px;
                transition: background 0.2s;
            }

            .category-header:hover {
                background: var(--color-button);
            }

            .category-header span {
                display: flex;
                align-items: center;
                gap: 6px;
            }

            .category-header .material-icons,
            .category-header [class^="icon-"] {
                font-size: 16px;
            }

            .category-progress {
                font-size: 11px;
                color: var(--color-subtle_text);
                display: flex;
                align-items: center;
                gap: 4px;
            }

            .expand-icon {
                font-size: 18px !important;
            }

            .achievement-grid {
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                gap: 8px;
                padding: 10px;
                background: var(--color-dark);
                border-radius: 0 0 6px 6px;
                margin-top: -2px;
            }

            .achievement-tile {
                aspect-ratio: 1;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                background: var(--color-back);
                border-radius: 6px;
                cursor: pointer;
                position: relative;
                border: 2px solid transparent;
                transition: transform 0.2s, border-color 0.2s;
            }

            .achievement-tile:hover {
                transform: scale(1.05);
            }

            .achievement-tile.unlocked {
                border-color: var(--tier-color);
            }

            .achievement-tile.bronze { --tier-color: #cd7f32; }
            .achievement-tile.silver { --tier-color: #c0c0c0; }
            .achievement-tile.gold { --tier-color: #ffd700; }
            .achievement-tile.platinum { --tier-color: #e5e4e2; }

            .achievement-tile.hidden:not(.unlocked) {
                opacity: 0.5;
            }

            .achievement-tile .material-icons,
            .achievement-tile [class^="icon-"] {
                font-size: 24px;
                color: var(--color-subtle_text);
            }

            .achievement-tile.unlocked .material-icons,
            .achievement-tile.unlocked [class^="icon-"] {
                color: var(--tier-color);
            }

            .achievement-tile .progress-bar {
                position: absolute;
                bottom: 0;
                left: 0;
                right: 0;
                height: 3px;
                background: var(--color-dark);
                border-radius: 0 0 4px 4px;
                overflow: hidden;
            }

            .achievement-tile .progress-bar div {
                height: 100%;
                transition: width 0.3s ease;
            }

            /* Activity Graph (GitHub-style) */
            .activity-content h4 {
                margin: 0 0 4px 0;
                display: flex;
                align-items: center;
                gap: 6px;
                font-size: 14px;
            }

            .activity-subtitle {
                color: var(--color-subtle_text);
                font-size: 11px;
                margin: 0 0 16px 0;
            }

            .activity-graph {
                background: var(--color-back);
                border-radius: 8px;
                padding: 16px;
                overflow-x: auto;
            }

            .activity-grid {
                display: flex;
                gap: 3px;
                margin-bottom: 12px;
            }

            .activity-week {
                display: flex;
                flex-direction: column;
                gap: 3px;
            }

            .activity-day {
                width: 10px;
                height: 10px;
                border-radius: 2px;
                background: var(--color-dark);
            }

            .activity-day.level-1 { background: #0e4429; }
            .activity-day.level-2 { background: #006d32; }
            .activity-day.level-3 { background: #26a641; }
            .activity-day.level-4 { background: #39d353; }

            .activity-legend {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                gap: 4px;
                font-size: 10px;
                color: var(--color-subtle_text);
            }

            .legend-squares {
                display: flex;
                gap: 2px;
            }

            .activity-stats {
                display: flex;
                gap: 16px;
                margin-top: 16px;
            }

            .activity-stat {
                flex: 1;
                background: var(--color-back);
                border-radius: 8px;
                padding: 12px;
                text-align: center;
            }

            .activity-stat-value {
                display: block;
                font-size: 24px;
                font-weight: bold;
                color: var(--color-accent);
            }

            .activity-stat-label {
                font-size: 11px;
                color: var(--color-subtle_text);
            }
        `);
    }

    // ============================================================
    // PLUGIN REGISTRATION
    // ============================================================

    BBPlugin.register(PLUGIN_ID, {
        title: 'CyberBench Stats',
        author: 'CyberAxe (OutLandishlyCrafted) - www.OutLandishlyCrafted.com',
        description: 'Track your Blockbench usage statistics and unlock achievements! View time spent, elements created, tool usage, and more. Includes 100 achievements across multiple categories.',
        icon: 'emoji_events',
        version: PLUGIN_VERSION,
        variant: 'both',
        about: `
# CyberBench Stats v${PLUGIN_VERSION}

**Track your Blockbench journey with stats and achievements!**

---

## Features

- <i class="material-icons">schedule</i> **Track Time** - See how long you've spent modeling, texturing, and animating
- <i class="material-icons">view_in_ar</i> **Count Elements** - Track cubes, meshes, groups, textures, animations created
- <i class="material-icons">handyman</i> **Tool Usage** - See which tools you use most
- <i class="material-icons">calendar_month</i> **Activity Graph** - GitHub-style calendar showing your daily activity
- <i class="material-icons">emoji_events</i> **100 Achievements** - Unlock achievements across 11 categories
- <i class="material-icons">download</i> **Export/Import** - Backup and restore your stats

---

## Achievement Categories

| Category | Achievements |
|----------|-------------|
| Getting Started | 10 |
| Cube Mastery | 10 |
| Time Invested | 10 |
| Tool Usage | 15 |
| Minecraft Bedrock | 10 |
| Minecraft Java | 10 |
| Hytale | 10 |
| Animation | 10 |
| Texturing | 10 |
| Generic | 5 |
| Secret | 5 |

---

## Achievement Tiers

- <span style="color:#cd7f32">**Bronze**</span> - Entry level milestones
- <span style="color:#c0c0c0">**Silver**</span> - Intermediate progress
- <span style="color:#ffd700">**Gold**</span> - Advanced achievements
- <span style="color:#e5e4e2">**Platinum**</span> - Master level accomplishments

Each tier has a unique unlock sound!

---

## How to Use

1. The plugin automatically tracks your activity
2. Open the Stats panel: **Help > About Plugins > CyberBench Stats**
3. Use the three tabs:
   - **Stats** - View time, elements, and session data
   - **Achievements** - Browse and track achievement progress
   - **Activity** - See your GitHub-style activity calendar
4. Click any achievement tile to see details and progress

---

## Stats Panel Features

### <i class="material-icons">bar_chart</i> Stats Tab
- Total time and time per mode (Edit, Paint, Animate, Display)
- Elements created (cubes, meshes, groups, textures, animations, keyframes)
- Session count and longest session
- Export, Import, and Reset buttons

### <i class="material-icons">emoji_events</i> Achievements Tab
- Visual grid of all achievements by category
- Progress bars for incomplete achievements
- Color-coded tiers (Bronze, Silver, Gold, Platinum)
- Click to view achievement details

### <i class="material-icons">calendar_month</i> Activity Tab
- 52-week activity calendar
- Color intensity shows activity level
- Hover for daily stats
- Total active days and edits count

---

## Tips

- Achievements unlock automatically as you work
- Hidden achievements are revealed when unlocked
- Export your stats regularly for backup
- Try to discover all the secret achievements!

---

## Author

**CyberAxe (OutLandishlyCrafted)**

[www.OutLandishlyCrafted.com](https://www.OutLandishlyCrafted.com)

CyberAxe creator of many Bedrock Addons and 100+ blockbench guides and Development is back with crazy and sometimes useful Plugins for Blockbench. Check out the other Plugins and Guides on the website or youtube channels

## Support

Donation and Support Welcome
Contact CyberAxe@OutLandishlyCrafted.com if you'd like to help.

---
*Made with 💥 by CyberAxe*
        `,

        onload() {
            // Load saved data
            DataPersistence.load();

            // Initialize idle detection
            IdleDetector.init();

            // Initialize stats tracker
            StatsTracker.init();

            // Create UI
            addCSS();
            createStatsPanel();
            createActions();

            // Initial achievement check
            setTimeout(() => {
                AchievementSystem.checkProgress();
            }, 1000);

            console.log('[CyberBench Stats] Plugin loaded successfully!');
            Blockbench.showQuickMessage('CyberBench Stats loaded!', 1500);
        },

        onunload() {
            // Save final data
            DataPersistence.saveImmediate();

            // Cleanup stats tracker
            StatsTracker.cleanup();

            // Cleanup idle detector
            IdleDetector.cleanup();

            // Remove UI elements
            if (statsPanel) {
                statsPanel.delete();
                statsPanel = null;
            }

            if (openStatsAction) {
                openStatsAction.delete();
                openStatsAction = null;
            }

            if (exportAction) {
                exportAction.delete();
                exportAction = null;
            }

            if (aboutAction) {
                aboutAction.delete();
                aboutAction = null;
            }

            if (importAction) {
                importAction.delete();
                importAction = null;
            }

            if (pluginCSS) {
                pluginCSS.delete();
                pluginCSS = null;
            }

            console.log('[CyberBench Stats] Plugin unloaded');
        }
    });

})();
