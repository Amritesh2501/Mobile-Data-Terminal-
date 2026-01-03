        function getTimestamp() {
            return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
        }


        // Global Error Handler for debugging
        window.onerror = function (message, source, lineno, colno, error) {
            const errorDiv = document.createElement('div');
            errorDiv.style.position = 'fixed';
            errorDiv.style.top = '10px';
            errorDiv.style.left = '10px';
            errorDiv.style.backgroundColor = 'rgba(255,0,0,0.9)';
            errorDiv.style.color = 'white';
            errorDiv.style.padding = '20px';
            errorDiv.style.zIndex = '999999';
            errorDiv.style.fontFamily = 'monospace';
            errorDiv.style.borderRadius = '5px';
            errorDiv.innerHTML = `<h3>RUNTIME ERROR</h3><p>${message}</p><p>${source}:${lineno}</p>`;
            document.body.appendChild(errorDiv);
            return false;
        };

        // Define the local user ID used for the current session
        let currentUserId = 'u1';



        const app = {
            state: {
                isAuthReady: true, // Always ready for local mock data

                view: 'DISPATCH',


                rosterFilter: 'ALL',

                // Mock Data Collections
                units: (typeof INITIAL_UNITS !== 'undefined' ? INITIAL_UNITS : []).map(u => {
                    // Try to map Department from Officer Data
                    if (typeof INITIAL_OFFICERS !== 'undefined') {
                        const officer = INITIAL_OFFICERS.find(o => o.name === u.name || o.callsign === u.callsign);
                        if (officer) {
                            u.department = officer.department || 'LSPD';
                        } else {
                            u.department = 'LSPD'; // Default
                        }
                    }
                    return u;
                }),
                calls: typeof INITIAL_CALLS !== 'undefined' ? INITIAL_CALLS : [],
                penalCodes: typeof INITIAL_PENAL_CODES !== 'undefined' ? INITIAL_PENAL_CODES : [],

                // --- SASP MDT MOCK DATA & STATE ---
                mdt: {
                    activeNav: 'reports',
                    activeItemId: 6,
                    activeFilter: 'ALL',
                    searchTerm: '',

                    filters: {
                        reports: ['ALL', 'INCIDENT', 'WARRANT', 'BOLO', 'REPORT', 'DOC', 'STATE IMPOUND'],
                        profiles: ['ALL', 'SUSPECTS', 'WITNESSES', 'VICTIMS', 'WARRANTS', 'MISSING'],
                        vehicles: ['ALL', 'STOLEN', 'IMPOUNDED', 'BOLO', 'CLEAR'],
                        weapons: ['ALL', 'EVIDENCE', 'STOLEN', 'ARMORY'],
                    },

                    mockOfficers: typeof INITIAL_OFFICERS !== 'undefined'
                        ? INITIAL_OFFICERS.map(o => ({
                            id: o.id,
                            name: o.name,
                            callsign: o.callsign,
                            rank: o.rank,
                            department: o.department, // Preserving department
                            cid: o.cid,
                            status: o.status,
                            active: o.status === 'Active'
                        }))
                        : [],

                    mockPersons: typeof INITIAL_PROFILES !== 'undefined' ? INITIAL_PROFILES : [],

                    mockVehicles: typeof INITIAL_MOCK_VEHICLES !== 'undefined' ? INITIAL_MOCK_VEHICLES : [],




                    data: {
                        reports: typeof INITIAL_REPORTS !== 'undefined' ? INITIAL_REPORTS : [],
                        profiles: typeof INITIAL_PROFILES !== 'undefined' ? INITIAL_PROFILES : [],
                        vehicles: typeof INITIAL_VEHICLES !== 'undefined' ? INITIAL_VEHICLES : [],
                        weapons: typeof INITIAL_WEAPONS !== 'undefined' ? INITIAL_WEAPONS : []
                    }
                },


                briefings: typeof INITIAL_BRIEFINGS !== 'undefined' ? INITIAL_BRIEFINGS : [],
                warrants: typeof INITIAL_WARRANTS !== 'undefined' ? INITIAL_WARRANTS : [],
                bolos: typeof INITIAL_BOLOS !== 'undefined' ? INITIAL_BOLOS : [],
                inmates: typeof INITIAL_INMATES !== 'undefined' ? INITIAL_INMATES : [],
                // Logs removed as per request

                // Runtime state
                currentUserUnit: null,
                tempSearchType: null,
                tempTargetId: null,
                // Track current primary calls for the ticker
                activePrimaryCalls: [],

                // --- MESSAGING SYSTEM STATE ---
                messages: {
                    activeChannelId: null, // Start with null or 'global'
                    channels: [
                        { id: 'global', name: 'Universal Dispatch', type: 'public', department: null, icon: 'fas fa-satellite-dish' },
                        { id: 'lspd', name: 'LSPD Secure', type: 'dept', department: 'LSPD', icon: 'fas fa-shield-alt' },
                        { id: 'bcso', name: 'BCSO Secure', type: 'dept', department: 'BCSO', icon: 'fas fa-star' },
                        { id: 'sast', name: 'SAST Secure', type: 'dept', department: 'SAST', icon: 'fas fa-road' }
                    ],
                    // Message History Map: channelId -> [Message Objects]
                    history: {
                        'global': [
                            { id: 1, senderId: 'sys', senderName: 'SYSTEM', content: 'Universal Dispatch Network Online.', timestamp: '00:00', type: 'system' }
                        ],
                        'lspd': [],
                        'bcso': [],
                        'sast': []
                    },
                    // List of active DM sessions
                    dms: [],
                    dmSearchTerm: ''
                }
            },

            setRosterFilter(filter) {
                this.state.rosterFilter = filter;
                this.renderDispatch();
            },

            init() {
                this.state.currentUserUnit = this.state.units.find(u => u.id === currentUserId);
                if (!this.state.currentUserUnit) {
                    this.state.currentUserUnit = { id: currentUserId, callsign: '??', name: 'MOCK USER', status: '10-8', parent: null, radio: '1', label: 'OFFICER' };
                    this.state.units.push(this.state.currentUserUnit);
                }

                // Initial UI rendering and intervals

                setInterval(() => this.clock(), 1000);
                this.clock();

                // DUMMY DATA GENERATOR: Vehicles & Linked Reports
                if (this.state.mdt.data.reports && this.state.mdt.data.profiles) {
                    const profiles = this.state.mdt.data.profiles;
                    const vehicles = this.state.mdt.data.vehicles;
                    const reports = this.state.mdt.data.reports;

                    // 1. Find Sequence Start
                    let maxInfo = reports.reduce((max, r) => (r.id > max ? r.id : max), 0);
                    // Handle cases where IDs might be strings or non-numeric
                    let nextId = Number(maxInfo) || 10000;

                    // 2. Create Dummy Vehicles (if profiles exist)
                    if (profiles.length > 0) {
                        const newVehicles = [
                            { plate: '88XYZ123', make: 'Ubermacht', model: 'Cypher', color: 'Black', owner: profiles[0].name, status: 'Valid' },
                            { plate: '55ABC999', make: 'Pfister', model: 'Comet', color: 'Red', owner: profiles[1] ? profiles[1].name : profiles[0].name, status: 'Stolen' }
                        ];

                        // Add to Vehicle Database
                        newVehicles.forEach(v => {
                            if (!vehicles.find(ex => ex.plate === v.plate)) {
                                vehicles.push({ ...v, id: v.plate, timestamp: Date.now() });
                            }
                        });

                        // 3. Create Linked Reports
                        const newReports = [
                            {
                                title: 'Grand Theft Auto',
                                type: 'INCIDENT',
                                status: 'FILED',
                                narrative: 'Vehicle reported stolen from Pink Cage Motel.',
                                vehiclesInvolved: [{ ...newVehicles[1] }], // Link the Stolen Comet
                                charges: [{ title: 'Grand Theft Auto (A)', id: 'PC-105' }]
                            },
                            {
                                title: 'Illegal Parking / Obstruction',
                                type: 'TRAFFIC',
                                status: 'FILED',
                                narrative: 'Vehicle blocking fire hydrant.',
                                vehiclesInvolved: [{ ...newVehicles[0] }], // Link the Cypher
                                charges: [{ title: 'Illegal Parking', id: 'VC-10' }]
                            }
                        ];

                        newReports.forEach((r, idx) => {
                            nextId++;
                            reports.push({
                                ...r,
                                id: nextId,
                                reportNumber: nextId,
                                timestamp: Date.now() - (idx * 3600000) // Staggered times
                            });
                        });

                        // 4. Create Linked Weapons
                        const newWeapons = [
                            { id: 'WEAP-991', make: 'Combat Pistol', type: 'Handgun', owner: profiles[0].name, status: 'Valid', issueDate: '2025-05-10', notes: 'Personal defense.' },
                            { id: 'WEAP-772', make: 'Pump Shotgun', type: 'Shotgun', owner: profiles[0].name, status: 'Stolen', issueDate: '2025-02-15' }
                        ];
                        const allWeapons = this.state.mdt.data.weapons || [];
                        newWeapons.forEach(w => {
                            if (!allWeapons.find(ew => ew.id === w.id)) {
                                allWeapons.push(w);
                            }
                        });
                        this.state.mdt.data.weapons = allWeapons;
                    }
                }

                // Perform initial render which calls renderUserProfile and renderDispatch
                this.render();

                // Global click listeners for modals/menus
                document.addEventListener('click', (e) => {
                    const ctx = document.getElementById('ctx-menu');
                    if (ctx.style.display === 'block' && !ctx.contains(e.target)) ctx.style.display = 'none';
                    if (!e.target.closest('.status-dropdown')) document.getElementById('status-menu').classList.remove('show');

                    document.querySelectorAll('.dots-dropdown').forEach(el => {
                        if (el.classList.contains('show') && !e.target.closest('.dots-menu-btn') && !e.target.closest('.dots-dropdown')) {
                            el.classList.remove('show');
                            el.closest('.call-card')?.classList.remove('z-active'); // FIX 1: Clear Z-index
                        }
                    });

                    if (e.target.classList.contains('modal-overlay')) {
                        e.target.style.display = 'none';
                    }
                });

            },

            // --- Utility Functions (Time, Status, UI Helpers) ---

            clock() {
                const now = new Date();
                const timeString = now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
                this.state.time = timeString;
                const el = document.getElementById('clock-time');
                if (el) el.textContent = timeString;
            },

            renderUserProfile() {
                const unit = this.state.currentUserUnit;
                if (!unit) {
                    document.getElementById('user-name-display').textContent = 'Error';
                    // document.getElementById('user-callsign-display').textContent = ''; // Removed due to error
                    document.getElementById('user-rank-display').textContent = 'UNKNOWN';
                    // document.getElementById('user-id-display').textContent = `UID: ${currentUserId}`; // Removed due to error
                    return;
                }

                const rank = unit.label.split(',')[0].trim() || 'Officer';

                document.getElementById('user-rank-display').textContent = rank.toUpperCase();
                document.getElementById('user-name-display').textContent = unit.name;
                // document.getElementById('user-callsign-display').textContent = `(${unit.callsign})`; // Removed due to error
                // document.getElementById('user-id-display').textContent = `UID: ${currentUserId} (Local)`; // Removed due to error
                this.updateStatusDisplay(unit.status);
            },

            updateStatusDisplay(s) {
                const display = document.getElementById('status-display');
                display.innerHTML = `<span class="icon-svg" style="font-size:0.6em;">●</span> ${s}`;
                display.className = 'current-status';
                if (s === '10-8') display.classList.add('st-green');
                else if (s === '10-6') display.classList.add('st-yellow');
                else display.classList.add('st-red');
            },

            setStatus(s) {
                if (!this.state.currentUserUnit) return this.addLog("Error: Unit not found.");

                const oldStatus = this.state.currentUserUnit.status;
                const unitId = currentUserId;

                // 1. Update Unit Status (local state only)
                this.state.currentUserUnit.status = s;
                this.updateStatusDisplay(s);

                const unitIndex = this.state.units.findIndex(u => u.id === unitId);
                if (unitIndex !== -1) this.state.units[unitIndex].status = s;

                // 2. Handle BUSY Marker Call (Local logic only)
                if (s === '10-6' && oldStatus !== '10-6') {
                    // Check if a BUSY marker already exists
                    let busyCall = this.state.calls.find(c => c.isBusyMarker);

                    if (busyCall) {
                        // Join existing busy call
                        if (!busyCall.attached.includes(unitId)) {
                            busyCall.attached.push(unitId);
                        }
                    } else {
                        // Create a NEW generic busy call marker
                        busyCall = {
                            id: Date.now(),
                            code: 'BUSY',
                            title: 'ADMINISTRATIVE (10-6)',
                            loc: 'HQ',
                            attached: [unitId],
                            alert: 'NONE',
                            radio: this.state.currentUserUnit.radio,
                            priority: 'Low',
                            isBusyMarker: true,
                            isPrimary: true,
                            timestamp: Date.now(),
                            docId: Date.now()
                        };
                        this.state.calls.unshift(busyCall);
                    }
                } else if (s !== '10-6' && oldStatus === '10-6') {
                    // Remove from busy marker call(s)
                    const busyCalls = this.state.calls.filter(c => c.isBusyMarker && c.attached.includes(unitId));
                    busyCalls.forEach(c => {
                        const idx = c.attached.indexOf(unitId);
                        if (idx > -1) c.attached.splice(idx, 1);
                    });

                    // Cleanup: Remove busy calls with NO attached units
                    this.state.calls = this.state.calls.filter(c => !c.isBusyMarker || c.attached.length > 0);
                }

                this.addLog(`Unit ${this.state.currentUserUnit.callsign} marked ${s}.`);
                document.getElementById('status-menu').classList.remove('show');
                this.render();
            },

            toggleStatusMenu() { document.getElementById('status-menu').classList.toggle('show'); },

            addLog(text) {
                console.log(`[MDT SYSTEM] ${text}`);
            },

            // --- View Switching ---
            setView(v) {
                document.querySelectorAll('.view-container').forEach(el => {
                    el.classList.add('hidden');
                    el.style.display = ''; // Clear potential inline overrides
                });
                document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

                document.getElementById(`btn-${v.toLowerCase()}`).classList.add('active');

                // Hide/Show Incident Bar based on view
                document.getElementById('ticker-bar-container').classList.toggle('active', v === 'DISPATCH');

                if (v === 'DASHBOARD') {
                    document.getElementById('dashboard-view').classList.remove('hidden');
                    this.state.view = 'DASHBOARD';
                    // Default to Briefings if accessing Dashboard
                    this.showDashboardSection('briefings');
                    this.renderDashboard('briefings'); // Assuming renderDashboard is a new function or a wrapper
                    document.getElementById('ticker-bar-container').classList.remove('active');
                } else if (v === 'MDT') {
                    document.getElementById('mdt-view').classList.remove('hidden');
                    this.state.view = 'MDT';
                    this.renderMdt();
                } else if (v === 'DISPATCH') {
                    document.getElementById('dispatch-interface').classList.remove('hidden');
                    this.state.view = 'DISPATCH';
                    this.renderDispatch();
                } else if (v === 'MESSAGES') {
                    const el = document.getElementById('messages-view');
                    el.classList.remove('hidden');
                    el.style.display = 'flex'; // STRICTLY ENFORCE FLEX
                    this.state.view = 'MESSAGES';
                    if (!this.state.messages.activeChannelId) this.state.messages.activeChannelId = 'global';
                    this.renderMessages();
                }

            },



            // New Dashboard Section Logic
            showDashboardSection(sectionId) {
                this.state.dashboardSection = sectionId;
                if (sectionId === 'home') {
                    document.getElementById('dash-home').style.display = 'flex';
                    document.querySelectorAll('.dash-section').forEach(el => el.classList.remove('active'));
                    return;
                }

                document.querySelectorAll('.dash-section').forEach(el => el.classList.remove('active'));

                const section = document.getElementById(`dash-${sectionId}`);
                if (section) {
                    section.classList.add('active');
                    if (sectionId === 'roster') this.renderRoster();
                    if (sectionId === 'penal') {
                        console.log("Opening Penal Section - Forcing Render");
                        this.renderPenalCodes('');
                    }
                }
            },

            renderPenalCodes(filter = '') {
                const container = document.getElementById('dash-penal-list');
                if (!container) return;

                // Ensure container is visible and stacked vertically for Categories
                container.style.display = 'flex';
                container.style.flexDirection = 'column';
                container.style.gap = '20px';

                const term = filter.toLowerCase();
                let codes = this.state.penalCodes;

                if (!codes) return;

                if (term) {
                    codes = codes.filter(c => c.title.toLowerCase().includes(term) || c.code.toLowerCase().includes(term));
                }

                if (codes.length === 0) {
                    container.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:20px; width:100%;">No codes found.</div>`;
                    return;
                }

                const categories = {};
                codes.forEach(c => {
                    const cat = c.category || 'Uncategorized';
                    if (!categories[cat]) categories[cat] = [];
                    categories[cat].push(c);
                });

                container.innerHTML = Object.keys(categories).map(catName => `
                    <div style="background:var(--bg-panel); border:1px solid var(--border); border-radius:8px; overflow:hidden; width:100%;">
                        <div style="padding:10px 15px; background:rgba(30, 41, 59, 0.5); font-weight:700; color:var(--accent-primary); border-bottom:1px solid var(--border); font-size:1rem;">
                            ${catName}
                        </div>
                        <div style="padding:15px; display:grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap:10px;">
                            ${categories[catName].map(c => `
                                <div style="padding:10px; background:var(--bg-card); border-radius:6px; border-left:3px solid ${(c.class && c.class.includes('Felony')) ? 'var(--prio-crit)' : 'var(--prio-med)'}; box-shadow:var(--shadow-sm);">
                                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                                        <div style="font-weight:700; color:var(--text-main); font-size:0.95rem;">${c.title || 'Unknown Title'}</div>
                                        <div style="font-family:var(--font-mono); font-size:0.8rem; color:var(--text-muted); white-space:nowrap; margin-left:5px;">${c.code || 'N/A'}</div>
                                    </div>
                                    <div style="font-size:0.85rem; color:#ccc; margin-top:4px; margin-bottom:8px; line-height:1.3;">${c.description || ''}</div>
                                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.8rem; color:var(--text-muted); border-top:1px solid rgba(255,255,255,0.1); padding-top:6px;">
                                        <div style="font-weight:600;">${c.class || 'Unknown'}</div>
                                        <div style="text-align:right;">
                                            <span style="color:#eab308; margin-right:8px; font-weight:600;">${c.jail_time || (c.months ? c.months + ' Months' : 'N/A')}</span>
                                            <span style="color:#10b981; font-weight:600;">$${c.fine || 0}</span>
                                        </div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `).join('');
            },





            // --- MDT/Report Logic (Local State) ---



            renderRoster() {
                const rList = document.getElementById('dash-roster-list');
                if (!rList) {
                    console.error('dash-roster-list not found');
                    return;
                }

                // Use mockOfficers (Full Roster)
                const roster = this.state.mdt.mockOfficers || [];

                // Empty State
                if (roster.length === 0) {
                    rList.innerHTML = '<div class="text-gray-400 text-center italic p-4">No officers found in roster.</div>';
                    return;
                }

                // Rank Weights for Sorting
                const RANK_WEIGHTS = {
                    'Commissioner': 100, 'Sheriff': 100, 'Chief': 100,
                    'Superintendent': 95, 'Undersheriff': 95, 'Asst. Chief': 95,
                    'Deputy Chief': 90, 'Commander': 90,
                    'Super Trooper': 88,
                    'Major': 85, 'Captain': 80,
                    'Lieutenant': 70,
                    'Head-Sergeant': 65,
                    'Sergeant First Class': 60,
                    'Sergeant': 55,
                    'Corporal': 50,
                    'Senior-Officer': 45, 'Senior-Deputy': 45, 'Senior-Trooper': 45,
                    'Officer First Class': 40, 'Deputy First Class': 40, 'Trooper First Class': 40,
                    'Officer': 30, 'Deputy': 30, 'Trooper': 30,
                    'Lil.Trooper': 25,
                    'Probationary Officer': 20, 'Probationary Deputy': 20,
                    'Solo Cadet': 15,
                    'Cadet': 10
                };
                const getRankWeight = (r) => RANK_WEIGHTS[r] || 0;

                // Group Departments
                const departments = { 'SAST': [], 'LSPD': [], 'BCSO': [], 'Other': [] };
                roster.forEach(u => {
                    if (departments[u.department]) departments[u.department].push(u);
                    else departments['Other'].push(u);
                });

                const deptNames = {
                    'SAST': 'San Andreas State Police',
                    'LSPD': 'Los Santos Police Department',
                    'BCSO': 'Blaine County Sheriff Office',
                    'Other': 'Unassigned Officers'
                };

                // Sort by Rank
                const sortRank = (a, b) => (getRankWeight(b.rank) || 0) - (getRankWeight(a.rank) || 0);
                ['SAST', 'LSPD', 'BCSO', 'Other'].forEach(d => departments[d].sort(sortRank));

                // Table Styles
                const thStyle = "text-align:left; padding:8px 10px; font-size:0.7rem; color:#64748b; font-weight:700; uppercase; letter-spacing:0.05em; border-bottom:2px solid #334155; white-space:nowrap;";
                const tdStyle = "padding:8px 10px; font-size:0.8rem; color:#e2e8f0; border-bottom:1px solid rgba(255,255,255,0.05); white-space:nowrap;";
                const rowStyle = "transition:background 0.2s;";

                // Helper to create table section
                const createDeptColumn = (dept, units) => {
                    // if (units.length === 0) return '';

                    return `
                        <div style="background: #1e293b; border: 1px solid #334155; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; height: 100%;">
                            <div style="padding: 12px 16px; background: #0f172a; border-bottom: 1px solid #334155; text-align: center;">
                                <h3 style="font-size: 1.25rem; font-weight: 900; color: white; letter-spacing: 0.1em; margin: 0; margin-bottom: 4px;">${dept}</h3>
                                <div style="font-size: 0.7rem; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 8px;">${deptNames[dept]}</div>
                                <span style="background: #334155; color: #94a3b8; font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 4px;">${units.length} Officers</span>
                            </div>
                            <div style="flex: 1; overflow-y: auto; overflow-x: auto;">
                                ${units.length === 0
                            ? `<div style="padding: 20px; text-align: center; font-style: italic; color: #64748b; font-size: 0.8rem;">No officers found.</div>`
                            : `<table style="width: 100%; border-collapse: collapse;">
                                        <thead>
                                            <tr>
                                                <th style="${thStyle} width: 40px;">STS</th>
                                                <th style="${thStyle}">Name / Callsign</th>
                                                <th style="${thStyle}">Rank</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${units.map(u => `
                                                <tr style="${rowStyle}" onmouseover="this.style.background='rgba(59, 130, 246, 0.1)'" onmouseout="this.style.background='transparent'">
                                                    <td style="${tdStyle} text-align: center;">
                                                        <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: ${u.status === 'Active' ? '#22c55e' : '#64748b'}; box-shadow: 0 0 8px ${u.status === 'Active' ? 'rgba(34, 197, 94, 0.4)' : 'transparent'};"></span>
                                                    </td>
                                                    <td style="${tdStyle}">
                                                        <div style="font-weight: 700; color: white;">${u.name}</div>
                                                        <div style="font-family: monospace; color: #60a5fa; font-size: 0.75rem;">${u.callsign} <span style="color:#64748b;">|</span> ${u.id}</div>
                                                    </td>
                                                    <td style="${tdStyle} color: #94a3b8; font-size: 0.75rem;">${u.rank}</td>
                                                </tr>
                                            `).join('')}
                                        </tbody>
                                    </table>`
                        }
                            </div>
                        </div>
                    `;
                };

                // Render Layout
                rList.innerHTML = `
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; height: calc(100vh - 250px); min-height: 500px; padding: 10px;">
                        ${createDeptColumn('LSPD', departments['LSPD'])}
                        ${createDeptColumn('BCSO', departments['BCSO'])}
                        ${createDeptColumn('SAST', departments['SAST'])}
                    </div>
                `;
            },

            // --- MDT METHODS ---

            setMdtNav(navType) {
                this.state.mdt.activeNav = navType;
                this.state.mdt.activeFilter = 'ALL';
                this.state.mdt.searchTerm = '';
                const searchInput = document.getElementById('mdt-search-input');
                if (searchInput) searchInput.value = '';

                const firstItem = this.state.mdt.data[navType][0];
                this.state.mdt.activeItemId = firstItem ? firstItem.id : null;

                this.renderMdt();
            },

            handleMdtSearch(term) {
                this.state.mdt.searchTerm = term.toLowerCase();
                this.renderMdtListPanel();
            },

            setMdtFilter(filter) {
                this.state.mdt.activeFilter = filter;
                this.renderMdtListPanel();
            },

            findMdtItem(navType, id) {
                const lookupId = String(id);
                return this.state.mdt.data[navType].find(item => String(item.id) === lookupId);
            },

            updateMdtDraft(id, field, value, shouldRender = false) {
                const navType = this.state.mdt.activeNav;
                const item = this.findMdtItem(navType, id);
                if (item) {
                    item[field] = value;
                    if (shouldRender) {
                        this.renderMdtDetailPanel();
                    }
                }
            },

            navigateToEntity(navType, id) {
                this.setMdtNav(navType);
                this.setActiveItem(id);
            },

            renderMdt() {
                if (this.state.view !== 'MDT') return;
                this.renderMdtNav();
                this.renderMdtListPanel();
                this.renderMdtDetailPanel();
            },

            renderMdtNav() {
                const navItems = document.querySelectorAll('#mdt-nav-bar button');
                navItems.forEach(button => {
                    const type = button.getAttribute('data-type');
                    if (type === this.state.mdt.activeNav) {
                        button.style.backgroundColor = 'rgba(59, 130, 246, 0.2)';
                        button.style.color = '#60a5fa';
                        button.style.borderLeft = '3px solid #60a5fa';
                    } else {
                        button.style.backgroundColor = 'transparent';
                        button.style.color = '#9ca3af';
                        button.style.borderLeft = '3px solid transparent';
                    }
                });

                const selectedReport = this.findMdtItem('reports', this.state.mdt.activeItemId);
                const headerEl = document.getElementById('nav-report-id');
                if (headerEl) headerEl.textContent = selectedReport ? (selectedReport.reportNumber || '--') : '--';
            },

            setActiveItem(itemId) {
                // CORE STATE UPDATE
                // Always convert to string to ensure strict matching
                const targetId = String(itemId);
                this.state.mdt.activeItemId = targetId;

                console.log(`[MDT] Set Active Item: ${targetId} `);

                // Force re-render of panels to reflect selection
                this.renderMdtListPanel();
                this.renderMdtDetailPanel();
            },

            renderMdtListPanel() {
                console.log('[MDT] Rendering List Panel');
                const navType = this.state.mdt.activeNav;
                const data = this.state.mdt.data[navType];

                const listTitle = document.getElementById('mdt-list-title');
                const listContent = document.getElementById('mdt-list-content');
                const filterTabs = document.getElementById('mdt-filter-tabs');
                const newRecordBtn = document.getElementById('mdt-new-record-btn');

                if (!listContent) return;

                listTitle.textContent = navType.charAt(0).toUpperCase() + navType.slice(1);
                listContent.innerHTML = '';

                // Render Filter Tabs
                const currentFilters = this.state.mdt.filters[navType] || ['ALL'];
                filterTabs.innerHTML = currentFilters.map(filter => `
            <button
        onclick="app.setMdtFilter('${filter}')"
        class="filter-tab px-3 py-1 text-xs font-semibold rounded transition-all duration-200
                        ${this.state.mdt.activeFilter === filter
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-blue-400'
                    }">
                        ${filter}
                    </button>
            `).join('');

                newRecordBtn.textContent = `NEW ${navType.toUpperCase()}`;

                // Filtering & Sorting
                let processedData = [...data];
                if (navType === 'reports') {
                    processedData.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                }

                if (this.state.mdt.activeFilter !== 'ALL') {
                    const filter = this.state.mdt.activeFilter;
                    processedData = processedData.filter(item => {
                        const status = (item.status || '').toUpperCase();
                        const type = (item.type || '').toUpperCase();
                        if (navType === 'reports') {
                            if (filter === 'CLOSED') return status === 'CLOSED';
                            return type === filter;
                        }
                        return status.includes(filter);
                    });
                }

                if (this.state.mdt.searchTerm) {
                    const term = this.state.mdt.searchTerm;
                    processedData = processedData.filter(item =>
                        Object.values(item).some(value =>
                            String(value).toLowerCase().includes(term)
                        )
                    );
                }

                if (processedData.length === 0) {
                    listContent.innerHTML = `<div class="p-6 text-center text-gray-500 bg-gray-900/70 rounded-lg">No Results Found</div>`;
                    return;
                }

                // Render Items
                processedData.forEach(item => {
                    const isSelected = String(item.id) === String(this.state.mdt.activeItemId);
                    let displayId = item.reportNumber || item.id;
                    let primaryLabel = item.title;
                    let secondaryLabel = item.id;
                    let badgeText = '';

                    // Mapping
                    if (navType === 'reports') {
                        secondaryLabel = `Officer ${item.officer} | ${item.date} `;
                        badgeText = item.isNew ? 'DRAFT' : item.type.toUpperCase();
                        displayId = item.reportNumber;
                    } else if (navType === 'profiles') {
                        primaryLabel = item.name;
                        secondaryLabel = `CID: ${item.id} | DOB: ${item.dob} `;
                        badgeText = item.status || 'Unknown';
                    } else if (navType === 'vehicles') {
                        primaryLabel = `${item.make} ${item.model} `;
                        secondaryLabel = `License: ${item.id} `;
                        badgeText = item.status;
                    } else if (navType === 'weapons') {
                        primaryLabel = `${item.type} (${item.caliber})`;
                        secondaryLabel = `ID: ${item.id} `;
                        badgeText = item.status;
                    }

                    const badgeClass = item.isNew ? 'bg-orange-600' : badgeText.includes('INCIDENT') || badgeText.includes('WARRANT') ? 'bg-red-700' : badgeText.includes('BOLO') ? 'bg-yellow-600' : 'bg-blue-700';

                    const listItemHtml = `
            <div
        id="item-${item.id}"
        onclick="app.setActiveItem('${item.id}')"
        class="list-item p-3 rounded-lg cursor-pointer transition-all duration-200 border-l-4
                        ${isSelected ? 'bg-blue-900/40 border-blue-500 shadow-md' : 'bg-gray-800/70 border-gray-800 hover:bg-gray-800'}">
            <div class="flex justify-between items-center">
                            <div class="truncate w-3/4">
                                <div class="text-sm font-semibold truncate text-white">${primaryLabel}</div>
                                <div class="text-xs text-gray-400 mt-0.5 font-mono">${secondaryLabel}</div>
                            </div>
                            <div class="flex-shrink-0 ml-2 text-right">
                                <span class="px-2 py-0.5 text-xs font-bold rounded ${badgeClass}">${badgeText}</span>
                                <div class="text-xs text-gray-500 mt-1">#${displayId}</div>
                            </div>
                        </div>
                    </div>
            `;
                    listContent.insertAdjacentHTML('beforeend', listItemHtml);
                });
            },

            renderMdtDetailPanel() {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                const navType = this.state.mdt.activeNav;
                const activeId = this.state.mdt.activeItemId;

                // 1. Find the Item
                const selectedItem = this.findMdtItem(navType, activeId);
                console.log(`[MDT] Rendering Detail for ID: ${activeId} `, selectedItem);

                // 2. Handle "No Selection" or "Not Found"
                if (!selectedItem) {
                    detailContent.innerHTML = `
            <div class="flex flex-col items-center justify-center h-[calc(100vh-48px)] text-gray-500">
                        <i class="fas fa-file-alt text-7xl mb-6 text-blue-600/50"></i>
                        <p class="text-2xl font-light text-white">SELECT REPORT</p>
                        <p class="text-sm mt-2 font-mono">Select a record from the center panel to view details.</p>
                    </div>
            `;
                    return;
                }

                // 3. Route to Correct View
                if (navType === 'reports') {
                    if (selectedItem.isNew === true) {
                        this.renderNewReportForm(selectedItem);
                    } else {
                        // Saved Report
                        try {
                            const htmlContent = this.renderSavedReportDetail(selectedItem);
                            detailContent.innerHTML = htmlContent;
                        } catch (e) {
                            console.error('[MDT] Error rendering saved report:', e);
                            detailContent.innerHTML = `<div class="p-8 text-center text-red-400 bg-red-900/20 rounded-lg border border-red-500/50">
                                <h3 class="font-bold text-lg mb-2">Error Loading Report</h3>
                                <p class="font-mono text-sm">${e.message}</p>
                            </div>`;
                        }
                    }
                    return;
                }

                // Profiles (New View)
                if (navType === 'profiles') {
                    if (selectedItem.isNew === true) {
                        try {
                            this.renderProfileEdit(selectedItem);
                        } catch (e) { console.error(e); }
                    } else {
                        try {
                            const html = this.renderProfileDetail(selectedItem);
                            detailContent.innerHTML = html;
                        } catch (e) { console.error(e); }
                    }
                    return;
                }

                if (navType === 'vehicles') {
                    if (selectedItem.isNew === true) {
                        try {
                            this.renderVehicleEdit(selectedItem);
                        } catch (e) { console.error(e); }
                    } else {
                        try {
                            this.renderVehicleDetail(selectedItem);
                        } catch (e) { console.error(e); }
                    }
                    return;
                }

                if (navType === 'weapons') {
                    if (selectedItem.isNew === true) {
                        try {
                            this.renderWeaponEdit(selectedItem);
                        } catch (e) {
                            console.error(e);
                        }
                    } else {
                        try {
                            this.renderWeaponDetail(selectedItem);
                        } catch (e) {
                            console.error(e);
                        }
                    }
                    return;
                }

                // Other Profiles (Weapons)
                this.renderGenericDetail(navType, selectedItem);
            },


            renderProfileEdit(profile) {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                const licenses = profile.licenses || { theory: false, car: false, bike: false, truck: false, pilot: false, weapons: false, hunting: false, fishing: false };

                // Helper for License Checkboxes
                const licCheck = (type, key, icon) => `
            <label id="lic-btn-${key}" class="flex flex-col items-center justify-center p-3 rounded-lg border cursor-pointer transition-all ${licenses[key] ? 'bg-green-900/20 border-green-500/50' : 'bg-slate-900/50 border-gray-700 hover:border-gray-500'}">
                <input type="checkbox" class="hidden" ${licenses[key] ? 'checked' : ''} onchange="app.updateProfileLicense('${profile.id}', '${key}', this.checked)">
                    <i id="lic-icon-${key}" class="fas ${icon} text-2xl mb-2 ${licenses[key] ? 'text-green-400' : 'text-gray-500'}"></i>
                    <span id="lic-text-${key}" class="text-[10px] uppercase font-bold tracking-widest ${licenses[key] ? 'text-green-400' : 'text-gray-500'}">${type}</span>
                </label>
        `;

                detailContent.innerHTML = `
            <div class="flex flex-col h-[calc(100vh-48px)] max-w-7xl mx-auto w-full p-4 gap-6 relative">

                    <!-- Header -->
                    <div class="flex justify-between items-center pb-4 border-b border-gray-700">
                        <div class="flex items-center gap-4">
                            <h1 class="text-3xl font-black text-white uppercase tracking-tight">Editing: ${profile.name || 'New Profile'}</h1>
                            <span class="bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded uppercase">EDIT MODE</span>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="app.saveMdtRecord('${profile.id}', true)" 
                                class="bg-green-600 hover:bg-green-500 text-white font-bold py-2 px-6 rounded shadow-lg transition-all flex items-center gap-2">
                                <i class="fas fa-save"></i> Save Profile
                            </button>
                        </div>
                    </div>

                    <div class="grid grid-cols-12 gap-8 h-full overflow-hidden">
                        
                        <!-- Left Column: Image & Bio -->
                        <div class="col-span-4 flex flex-col gap-6">
                            <!-- Image Preview -->
                            <div class="bg-slate-900 border border-slate-700 rounded-lg p-2 flex flex-col items-center justify-center min-h-[300px] relative group overflow-hidden">
                                ${profile.image
                        ? `<img src="${profile.image}" class="w-full h-auto object-cover rounded shadow-md" onerror="this.src='https://placehold.co/400x500/1e293b/475569?text=No+Photo'">`
                        : `<div class="text-gray-600 text-center"><i class="fas fa-user-circle text-6xl mb-2"></i><br>No Photo</div>`
                    }
                                <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                    <span class="text-white font-bold uppercase text-xs">Preview</span>
                                </div>
                            </div>
                            
                            <!-- Image Input -->
                            <div class="bg-slate-800/50 p-4 rounded border border-slate-700">
                                <label class="block text-gray-500 text-xs font-bold uppercase mb-2">Mugshot URL</label>
                                <input type="text" value="${profile.image || ''}" 
                                    class="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm focus:border-blue-500 transition-colors code-font"
                                    placeholder="https://..."
                                    onchange="app.updateMdtDraft('${profile.id}', 'image', this.value)">
                            </div>
                        </div>

                        <!-- Right Column: Details Form -->
                        <div class="col-span-8 overflow-y-auto pr-2">
                            <div class="bg-slate-900/50 border border-slate-700 rounded-lg p-6 space-y-4">
                                
                                <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-gray-500 text-xs font-bold uppercase mb-1">Full Name</label>
                            <input type="text" value="${profile.name || ''}" 
                                class="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:border-blue-500 transition-colors"
                                oninput="app.updateMdtDraft('${profile.id}', 'name', this.value)">
                        </div>
                        <div>
                            <label class="block text-gray-500 text-xs font-bold uppercase mb-1">Date of Birth</label>
                            <input type="text" value="${profile.dob || ''}" 
                                class="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:border-blue-500 transition-colors"
                                placeholder="YYYY-MM-DD"
                                oninput="app.updateMdtDraft('${profile.id}', 'dob', this.value)">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-gray-500 text-xs font-bold uppercase mb-1">Nationality</label>
                            <input type="text" value="${profile.nationality || ''}" 
                                class="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:border-blue-500 transition-colors"
                                oninput="app.updateMdtDraft('${profile.id}', 'nationality', this.value)">
                        </div>
                        <div>
                            <label class="block text-gray-500 text-xs font-bold uppercase mb-1">Phone Number</label>
                            <input type="text" value="${profile.phone || ''}" 
                                class="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:border-blue-500 transition-colors"
                                placeholder="555-0100"
                                oninput="app.updateMdtDraft('${profile.id}', 'phone', this.value)">
                        </div>
                    </div>

                    <div>
                        <label class="block text-gray-500 text-xs font-bold uppercase mb-1">Current Address</label>
                        <input type="text" value="${profile.address || ''}" 
                            class="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:border-blue-500 transition-colors"
                            placeholder="Street Address, Apt #"
                            oninput="app.updateMdtDraft('${profile.id}', 'address', this.value)">
                    </div>

                    <!-- Licenses Section -->
                     <div class="bg-slate-800/30 p-4 rounded border border-slate-700/50">
                        <label class="block text-gray-500 text-xs font-bold uppercase mb-3">Licenses & Certifications</label>
                        <div class="grid grid-cols-4 gap-3">
                            ${licCheck('Driver', 'car', 'fa-car')}
                            ${licCheck('Motorcycle', 'bike', 'fa-motorcycle')}
                            ${licCheck('CDL / Truck', 'truck', 'fa-truck')}
                            ${licCheck('Pilot', 'pilot', 'fa-plane')}
                            ${licCheck('Weapon', 'weapons', 'fa-gun')}
                            ${licCheck('Hunting', 'hunting', 'fa-paw')}
                            ${licCheck('Fishing', 'fishing', 'fa-fish')}
                            ${licCheck('Bar', 'bar', 'fa-certificate')}
                        </div>
                    </div>

                             <!-- Images (Gallery) -->
                             <div class="bg-slate-900 border border-slate-700 rounded-xl p-6">
                                <h3 class="text-blue-400 text-xs font-bold uppercase tracking-widest mb-4">Gallery Images (URLs)</h3>
                                <textarea class="w-full bg-slate-800 border border-slate-700 rounded p-4 text-white focus:border-blue-500 h-24 font-mono text-xs" 
                                    placeholder="https://example.com/image1.jpg, https://example.com/image2.png"
                                    onchange="app.updateProfileImages('${profile.id}', this.value)">${(profile.images || []).join(', ')}</textarea>
                                <p class="text-xs text-gray-500 mt-2">Enter image URLs separated by commas.</p>
                            </div>

                            <!-- Notes -->
                            <div class="bg-slate-900 border border-slate-700 rounded-xl p-6">
                                <h3 class="text-blue-400 text-xs font-bold uppercase tracking-widest mb-4">Officer Notes</h3>
                                <textarea class="w-full bg-slate-800 border border-slate-700 rounded p-4 text-white focus:border-blue-500 h-32 font-mono" oninput="app.updateMdtDraft('${profile.id}', 'notes', this.value)">${profile.notes || ''}</textarea>
                            </div>

                        </div>
                    </div>
                 </div>
            `;
            },

            updateProfileLicense(id, key, value) {
                const profile = this.findMdtItem('profiles', id);
                if (!profile) return;
                if (!profile.licenses) profile.licenses = {};
                profile.licenses[key] = value;

                // Direct DOM Update to prevent form reset on re-render
                const btn = document.getElementById(`lic-btn-${key}`);
                const icon = document.getElementById(`lic-icon-${key}`);
                const text = document.getElementById(`lic-text-${key}`);

                if (btn && icon && text) {
                    if (value) {
                        // Active State
                        btn.className = "flex flex-col items-center justify-center p-3 rounded-lg border cursor-pointer transition-all bg-green-900/20 border-green-500/50";
                        icon.classList.remove('text-gray-500');
                        icon.classList.add('text-green-400');
                        text.classList.remove('text-gray-500');
                        text.classList.add('text-green-400');
                    } else {
                        // Inactive State
                        btn.className = "flex flex-col items-center justify-center p-3 rounded-lg border cursor-pointer transition-all bg-slate-900/50 border-gray-700 hover:border-gray-500";
                        icon.classList.add('text-gray-500');
                        icon.classList.remove('text-green-400');
                        text.classList.add('text-gray-500');
                        text.classList.remove('text-green-400');
                    }
                }
            },

            updateProfileTags(id, valueString) {
                const profile = this.findMdtItem('profiles', id);
                if (!profile) return;
                profile.tags = valueString.split(',').map(t => t.trim()).filter(t => t.length > 0);
            },

            updateProfileImages(id, valueString) {
                const profile = this.findMdtItem('profiles', id);
                if (!profile) return;
                profile.images = valueString.split(',').map(t => t.trim()).filter(t => t.length > 0);
            },

            renderProfileDetail(profile) {
                // Ensure Arrays exist
                const licenses = profile.licenses || { theory: false, car: false, bike: false, truck: false, pilot: false, weapons: false, hunting: false, fishing: false };

                // Dynamic Vehicle Linking (Combine directly assigned + string matched owner)
                // Using case-insensitive partial match for robust linking
                const linkedVehicles = (this.state.mdt.data.vehicles || []).filter(v => {
                    const vehOwner = (v.owner || '').toLowerCase();
                    const profName = (profile.name || '').toLowerCase();
                    return vehOwner && profName && (vehOwner.includes(profName) || profName.includes(vehOwner));
                });
                const directVehicles = profile.vehicles || [];

                // Deduplicate by plate
                const vehicleMap = new Map();
                [...directVehicles, ...linkedVehicles].forEach(v => vehicleMap.set(v.plate, v));
                const vehicles = Array.from(vehicleMap.values());

                // Dynamic Weapon Linking
                const linkedWeapons = (this.state.mdt.data.weapons || []).filter(w => {
                    const wOwner = (w.owner || '').toLowerCase();
                    const profName = (profile.name || '').toLowerCase();
                    return wOwner && profName && (wOwner.includes(profName) || profName.includes(wOwner));
                });

                const properties = profile.properties || [];
                const convictions = profile.convictions || [];
                const investigations = profile.investigations || [];

                // Helper for License Icons
                const licIcon = (type, active, icon) => `
            <div class="flex flex-col items-center justify-center p-3 rounded-lg border bg-slate-900/50 ${active ? 'border-green-500/50 text-green-400' : 'border-red-500/30 text-red-500/50 grayscale'}">
                        <i class="fas ${icon} text-2xl mb-2"></i>
                        <span class="text-[10px] uppercase font-bold tracking-widest">${type}</span>
                    </div>
            `;

                return `
            <div class="flex flex-col h-[calc(100vh-48px)] max-w-7xl mx-auto w-full p-4 gap-6">
                    
                    <!-- Header -->
                    <div class="flex justify-between items-center pb-4 border-b border-gray-700">
                        <h1 class="text-4xl font-black text-white uppercase tracking-tight">${profile.name}</h1>
                        <button onclick="app.toggleMdtEditMode('${profile.id}')" class="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded font-bold uppercase text-sm shadow-lg shadow-blue-600/20 transition-all">
                            Edit Profile
                        </button>
                    </div>

                    <div class="grid grid-cols-12 gap-6 h-full overflow-hidden">
                        
                        <!-- LEFT COLUMN: PHOTO & TAGS (3/12) -->
                        <div class="col-span-3 flex flex-col gap-6 overflow-y-auto pr-2">
                            
                            <!-- Photo Card -->
                            <div class="bg-slate-900 border border-slate-700 rounded-xl p-6 flex flex-col items-center justify-center shadow-lg">
                                <div class="w-48 h-48 rounded-full border-4 border-blue-500/30 overflow-hidden mb-4 shadow-inner bg-black relative group">
                                    <img src="${profile.image || 'https://placehold.co/400?text=NO+IMAGE'}" class="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity">
                                    <div class="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                                        <i class="fas fa-camera text-white text-3xl"></i>
                                    </div>
                                </div>
                                <span class="text-xs font-bold text-gray-500 uppercase tracking-widest text-center">Profile Photo</span>
                            </div>

                            <!-- Tags -->
                            <div class="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-lg">
                                <h3 class="text-gray-400 text-xs font-bold uppercase tracking-widest mb-4 border-b border-gray-700 pb-2">Tags</h3>
                                <div class="flex flex-wrap gap-2">
                                    ${(profile.tags || ['New File']).map(tag => `
                                        <span class="px-3 py-1 rounded bg-green-900/30 text-green-400 border border-green-500/30 text-xs font-bold uppercase">${tag}</span>
                                    `).join('')}
                                </div>
                            </div>

                            <!-- Notes -->
                            <div class="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-lg flex-1">
                                <h3 class="text-gray-400 text-xs font-bold uppercase tracking-widest mb-4 border-b border-gray-700 pb-2">Notes</h3>
                                <div class="text-gray-300 text-sm leading-relaxed font-mono">
                                    ${profile.notes || 'No notes on file.'}
                                </div>
                            </div>
                        </div>

                        <!-- MIDDLE COLUMN: LICENSES & BIO (5/12) -->
                        <div class="col-span-4 flex flex-col gap-6 overflow-y-auto pr-2">
                            
                            <!-- Licenses -->
                            <div class="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-lg">
                                <h3 class="text-blue-400 text-sm font-bold uppercase tracking-widest mb-1">Licenses & Certifications</h3>
                                <p class="text-gray-500 text-xs mb-4">Active (Green) / Inactive (Red)</p>
                                
                                <div class="grid grid-cols-4 gap-3">
                                    ${licIcon('Driver', licenses.car, 'fa-car')}
                                    ${licIcon('Bike', licenses.bike, 'fa-motorcycle')}
                                    ${licIcon('Truck', licenses.truck, 'fa-truck')}
                                    ${licIcon('Pilot', licenses.pilot, 'fa-plane')}
                                    ${licIcon('Weapon', licenses.weapons, 'fa-crosshairs')}
                                    ${licIcon('Hunt', licenses.hunting, 'fa-paw')}
                                    ${licIcon('Fish', licenses.fishing, 'fa-fish')}
                                    ${licIcon('Bar', licenses.bar, 'fa-gavel')}
                                </div>
                            </div>

                            <!-- Core Identifiers -->
                            <div class="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-lg flex-1">
                                <h3 class="text-blue-400 text-sm font-bold uppercase tracking-widest mb-6 border-b border-gray-700 pb-2">Core Identifiers</h3>
                                
                                <div class="space-y-6">
                                    <div>
                                        <p class="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">State ID (CID)</p>
                                        <p class="text-white text-xl font-mono tracking-wider">${profile.cid || profile.id}</p>
                                    </div>
                                    <div>
                                        <p class="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">Date of Birth</p>
                                        <p class="text-white text-xl font-mono">${profile.dob}</p>
                                    </div>
                                     <div>
                                        <p class="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">Nationality</p>
                                        <p class="text-white text-lg">${profile.nationality || 'San Andreas'}</p>
                                    </div>
                                     <div>
                                        <p class="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">Phone Number</p>
                                        <p class="text-white text-lg font-mono">${profile.phone || 'Unknown'}</p>
                                    </div>
                                     <div>
                                        <p class="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">Last Known Address</p>
                                        <p class="text-white text-base max-w-xs break-words">${profile.address}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- RIGHT COLUMN: RECORDS (4/12) -->
                        <div class="col-span-5 flex flex-col gap-6 max-h-full overflow-y-auto pr-2">
                             
                            <!-- Helper for List Sections -->
                            ${(() => {
                        const renderSection = (title, items, emptyText) => `
                                    <div class="mb-6">
                                        <h3 class="text-blue-400 text-xs font-bold uppercase tracking-widest mb-3 border-b border-slate-700 pb-1">${title}</h3>
                                        ${items && items.length > 0 ? items.map(i => `
                                            <div class="bg-slate-800/50 border border-slate-700 p-3 rounded mb-2 text-sm text-gray-300">
                                                ${i}
                                            </div>
                                        `).join('') : `<p class="text-gray-600 italic text-sm">${emptyText}</p>`}
                                    </div>
                                `;
                        return `
                                    <div class="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-lg min-h-full">
                                        <h3 class="text-blue-400 text-xl font-bold mb-6">Official Records</h3>
                                        
                                        ${renderSection('Vehicles (Registered)', vehicles.map(v => `${v.model} (${v.plate})`), 'No registered vehicles.')}
                                        ${renderSection('Registered Weapons', linkedWeapons.map(w => `${w.make} [${w.id}]`), 'No registered weapons found.')}
                                        ${renderSection('Properties (Owned/Rented)', properties, 'No properties found.')}
                                        ${renderSection('Convictions & Status', convictions, 'Clean Record.')}
                                        ${renderSection('Involved Investigations', investigations, 'No active investigations.')}

                                        <!-- Gallery Display -->
                                        <div class="mt-6 border-t border-slate-700 pt-6">
                                            <h3 class="text-blue-400 text-xs font-bold uppercase tracking-widest mb-4">Profile Gallery</h3>
                                            ${(profile.images && profile.images.length > 0) ? `
                                                <div class="grid grid-cols-2 gap-2">
                                                    ${profile.images.map(img => `
                                                        <div class="relative group aspect-square rounded overflow-hidden border border-slate-700 bg-black cursor-pointer" onclick="app.openLightbox('${img}')">
                                                            <img src="${img}" class="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity">
                                                        </div>
                                                    `).join('')}
                                                </div>
                                            ` : '<div class="text-gray-600 italic text-sm">No images in gallery.</div>'}
                                        </div>
                                    </div>
                                `;
                    })()}

                        </div>

                    </div>
                </div>
            `;
            },

            renderVehicleEdit(vehicle) {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                const statusOptions = ['Valid', 'Stolen', 'Impounded', 'State Impound', 'Seized', 'BOLO'];

                // Helper for inputs
                const generateInput = (label, field, type = 'text', placeholder = '') => `
                    <div class="mb-4">
                        <label class="block text-gray-500 text-xs font-bold uppercase mb-1">${label}</label>
                        <input type="${type}" value="${vehicle[field] || ''}" 
                            class="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-blue-500 transition-colors"
                            placeholder="${placeholder}"
                            oninput="app.updateMdtDraft('${vehicle.id}', '${field}', this.value)">
                    </div>
                `;

                detailContent.innerHTML = `
            <div class="flex flex-col h-[calc(100vh-48px)] max-w-5xl mx-auto w-full p-4 gap-6 relative">

                    <!-- Header -->
                    <div class="flex justify-between items-center pb-4 border-b border-gray-700">
                        <div class="flex items-center gap-4">
                            <h1 class="text-3xl font-black text-white uppercase tracking-tight">
                                ${vehicle.isNew ? 'New Vehicle Registration' : 'Editing Vehicle'}
                            </h1>
                            <span class="bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded uppercase">
                                ${vehicle.isNew ? 'DRAFT' : 'EDIT MODE'}
                            </span>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="app.saveMdtRecord('${vehicle.id}', true)" 
                                class="bg-green-600 hover:bg-green-500 text-white font-bold py-2 px-6 rounded shadow-lg transition-all flex items-center gap-2">
                                <i class="fas fa-save"></i> Save Record
                            </button>
                        </div>
                    </div>

                    <div class="grid grid-cols-12 gap-8 h-full overflow-hidden">
                        
                        <!-- Left Column: Image & Status -->
                        <div class="col-span-4 flex flex-col gap-6">
                            <!-- Image Preview -->
                            <div class="bg-slate-900 border border-slate-700 rounded-lg p-2 flex flex-col items-center justify-center min-h-[200px] relative group overflow-hidden">
                                ${vehicle.image
                        ? `<img src="${vehicle.image}" class="w-full h-auto object-cover rounded shadow-md" onerror="this.src='https://placehold.co/400x250/1e293b/475569?text=No+Image'">`
                        : `<div class="text-gray-600 text-center"><i class="fas fa-car text-6xl mb-2"></i><br>No Image Provided</div>`
                    }
                                <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                    <span class="text-white font-bold uppercase text-xs">Preview</span>
                                </div>
                            </div>
                            
                            ${generateInput('Image URL', 'image', 'text', 'https://...')}

                            <!-- Status Dropdown -->
                            <div class="bg-slate-800/50 p-4 rounded border border-slate-700">
                                <label class="block text-gray-500 text-xs font-bold uppercase mb-2">Vehicle Status</label>
                                <div class="grid grid-cols-2 gap-2">
                                    ${statusOptions.map(opt => `
                                        <button onclick="app.updateMdtDraft('${vehicle.id}', 'status', '${opt}', true)"
                                            class="px-2 py-2 text-xs font-bold rounded border transition-all ${vehicle.status === opt
                            ? 'bg-blue-600 border-blue-500 text-white shadow'
                            : 'bg-slate-900 border-slate-700 text-gray-400 hover:border-gray-500'}">
                                            ${opt}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                        </div>

                        <!-- Right Column: Details Form -->
                        <div class="col-span-8 overflow-y-auto pr-2">
                            <div class="bg-slate-900/50 border border-slate-700 rounded-lg p-6 space-y-4">
                                <div class="grid grid-cols-2 gap-4">
                                    ${generateInput('License Plate', 'plate', 'text', 'XYZ 123')}
                                    ${generateInput('Color', 'color', 'text', 'Black')}
                                </div>
                                
                                <div class="grid grid-cols-2 gap-4">
                                    ${generateInput('Make', 'make', 'text', 'Ubermacht')}
                                    ${generateInput('Model', 'model', 'text', 'Cypher')}
                                </div>

                                ${generateInput('Owner Name', 'owner', 'text', 'Citizen Name')}

                                <!-- Notes -->
                                <div>
                                    <label class="block text-gray-500 text-xs font-bold uppercase mb-1">Vehicle Notes</label>
                                    <textarea class="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:border-blue-500 transition-colors h-32 resize-none"
                                        placeholder="Enter notes, identifying features, or history..."
                                        oninput="app.updateMdtDraft('${vehicle.id}', 'notes', this.value)">${vehicle.notes || ''}</textarea>
                                </div>
                            </div>
                        </div>
                    </div>
            </div>
                `;
            },

            renderVehicleDetail(vehicle) {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                const statusColors = {
                    'Valid': 'bg-green-600',
                    'Stolen': 'bg-red-600',
                    'Impounded': 'bg-orange-600',
                    'State Impound': 'bg-red-800',
                    'Seized': 'bg-purple-600',
                    'BOLO': 'bg-yellow-600'
                };
                const badgeColor = statusColors[vehicle.status] || 'bg-gray-600';

                // Helper for fields
                const field = (label, val, full = false) => `
                    <div class="${full ? 'col-span-2' : ''}">
                        <div class="text-blue-400 text-xs font-bold uppercase tracking-widest">${label}</div>
                        <div class="text-white text-lg font-mono mt-1">${val || '-'}</div>
                    </div>
                `;

                detailContent.innerHTML = `
                <div class="flex flex-col h-[calc(100vh-48px)] overflow-y-auto relative z-10 p-2">
                    <!-- Header -->
                    <div class="flex items-start justify-between pb-6 mb-6 border-b-2 border-slate-800">
                        <div class="flex items-center space-x-6">
                            <div class="w-24 h-16 bg-slate-800 rounded flex items-center justify-center overflow-hidden border border-slate-700 shadow-lg">
                                ${vehicle.image
                        ? `<img src="${vehicle.image}" class="w-full h-full object-cover" onclick="app.openLightbox(this.src)">`
                        : `<i class="fas fa-car text-3xl text-slate-600"></i>`
                    }
                            </div>
                            <div>
                                <h1 class="text-4xl font-black text-white uppercase tracking-tight">${vehicle.make || 'Unknown'} ${vehicle.model || 'Model'}</h1>
                                <div class="flex items-center gap-3 mt-1">
                                    <span class="text-lg text-gray-400 font-mono bg-slate-900 px-2 py-0.5 rounded border border-slate-700">${vehicle.plate || 'NO PLATE'}</span>
                                    <span class="px-2 py-0.5 text-xs font-bold rounded uppercase ${badgeColor} text-white shadow-sm">${vehicle.status || 'Unknown'}</span>
                                </div>
                            </div>
                        </div>
                        <button onclick="app.toggleMdtEditMode('${vehicle.id}')" class="bg-slate-800 hover:bg-blue-900 text-blue-400 hover:text-white px-4 py-2 rounded text-xs font-bold uppercase transition-all flex items-center gap-2 border border-slate-700 hover:border-blue-500">
                            <i class="fas fa-edit"></i> Edit Vehicle
                        </button>
                    </div>

                    <!-- Content Grid -->
                    <div class="grid grid-cols-12 gap-8">
                        <!-- Left Info Panel -->
                        <div class="col-span-8 space-y-6">
                            <div class="bg-slate-900/50 border border-slate-800 rounded-lg p-6 shadow-xl">
                                <h3 class="text-gray-500 font-bold uppercase text-sm mb-4 border-b border-slate-800 pb-2">Registration Details</h3>
                                <div class="grid grid-cols-2 gap-y-6 gap-x-8">
                                    ${field('Owner', vehicle.owner, true)}
                                    ${field('Color', vehicle.color)}
                                    ${field('Class', vehicle.class || 'Unknown')}
                                    ${field('Registration Date', new Date(vehicle.timestamp || Date.now()).toLocaleDateString())}
                                </div>
                            </div>

                            <div class="bg-slate-900/50 border border-slate-800 rounded-lg p-6 shadow-xl">
                                <h3 class="text-gray-500 font-bold uppercase text-sm mb-4 border-b border-slate-800 pb-2">Officer Notes / Flags</h3>
                                <p class="text-gray-300 font-mono text-sm leading-relaxed whitespace-pre-wrap">${vehicle.notes || 'No notes filed.'}</p>
                            </div>
                        </div>

                        <!-- Right Stats/Activity Panel -->
                        <div class="col-span-4 space-y-4">
                             <div class="bg-slate-800/30 border border-slate-700/50 rounded p-4">
                                <div class="text-xs text-gray-500 uppercase font-bold mb-2">Database ID</div>
                                <div class="font-mono text-sm text-blue-300">${vehicle.id}</div>
                             </div>
                             
                             <!-- Linked Incidents -->
                             <div class="bg-slate-900/50 border border-slate-800 rounded-lg p-4 shadow-xl">
                                <h3 class="text-gray-500 font-bold uppercase text-xs mb-3 border-b border-slate-800 pb-2">Linked Incidents</h3>
                                <div class="space-y-2 max-h-60 overflow-y-auto">
                                   ${(() => {
                        // Find reports where this vehicle is involved
                        const reports = this.state.mdt.data.reports || [];
                        const vid = String(vehicle.id);
                        const plate = (vehicle.plate || '').toUpperCase();

                        const relevantReports = reports.filter(r => {
                            // 1. Explicit Link (via vehiclesInvolved array)
                            const isLinked = (r.vehiclesInvolved || []).some(v => String(v.id) === vid || (plate && String(v.plate) === plate));
                            // 2. Text Match (legacy fallback)
                            const isTextMatch = plate && (r.title.includes(plate) || r.narrative.includes(plate));

                            return isLinked || isTextMatch;
                        });

                        if (relevantReports.length === 0) return `<div class="text-xs text-gray-600 italic">No linked reports found.</div>`;

                        return relevantReports.map(r => {
                            const primaryCharge = (r.charges && r.charges.length > 0) ? r.charges[0].title : (r.type || 'No Charges');
                            return `
                                            <div onclick="app.navigateToEntity('reports', '${r.id}')" 
                                                class="bg-slate-800 hover:bg-slate-700 p-3 rounded cursor-pointer border border-slate-700 hover:border-blue-500 transition-colors">
                                                <div class="flex justify-between items-start mb-1">
                                                    <span class="text-blue-400 font-bold text-xs">#${r.reportNumber || r.id}</span>
                                                    <span class="text-gray-500 text-[10px]">${new Date(r.timestamp).toLocaleDateString()}</span>
                                                </div>
                                                <div class="text-white text-sm font-semibold truncate mb-1">${r.title}</div>
                                                <div class="text-gray-400 text-xs flex items-center gap-1">
                                                     <i class="fas fa-gavel text-[10px]"></i> <span class="truncate">${primaryCharge}</span>
                                                </div>
                                            </div>
                                        `;
                        }).join('');
                    })()}
                                </div>
                             </div>
                        </div>
                    </div>
                </div>
                `;
            },


            renderWeaponEdit(weapon) {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                const statusOptions = ['Valid', 'Stolen', 'Missing', 'Broken', 'Evidence'];

                // Helper for inputs
                const generateInput = (label, field, type = 'text', placeholder = '') => `
                    <div class="mb-4">
                        <label class="block text-gray-500 text-xs font-bold uppercase mb-1">${label}</label>
                        <input type="${type}" value="${weapon[field] || ''}" 
                            class="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-blue-500 transition-colors"
                            placeholder="${placeholder}"
                            oninput="app.updateMdtDraft('${weapon.id}', '${field}', this.value)">
                    </div>
                `;

                detailContent.innerHTML = `
            <div class="flex flex-col h-[calc(100vh-48px)] max-w-5xl mx-auto w-full p-4 gap-6 relative">

                    <!-- Header -->
                    <div class="flex justify-between items-center pb-4 border-b border-gray-700">
                        <div class="flex items-center gap-4">
                            <h1 class="text-3xl font-black text-white uppercase tracking-tight">
                                ${weapon.isNew ? 'New Weapon Registration' : 'Editing Weapon'}
                            </h1>
                            <span class="bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded uppercase">
                                ${weapon.isNew ? 'DRAFT' : 'EDIT MODE'}
                            </span>
                        </div>
                        <div class="flex gap-2">
                             <button onclick="app.saveMdtRecord('${weapon.id}', true)" 
                                class="bg-green-600 hover:bg-green-500 text-white font-bold py-2 px-6 rounded shadow-lg transition-all flex items-center gap-2">
                                <i class="fas fa-save"></i> Save Record
                            </button>
                        </div>
                    </div>

                    <div class="grid grid-cols-12 gap-8 h-full overflow-hidden">
                        
                        <!-- Left Column: Status & Meta -->
                        <div class="col-span-4 flex flex-col gap-6">
                            
                            <div class="bg-slate-900 border border-slate-700 rounded-lg p-6 flex flex-col items-center justify-center min-h-[150px]">
                                <i class="fas fa-gun text-6xl text-slate-600 mb-4"></i>
                                <span class="text-gray-500 font-bold uppercase text-xs">Weapon Profile</span>
                            </div>

                            <!-- Status Dropdown -->
                            <div class="bg-slate-800/50 p-4 rounded border border-slate-700">
                                <label class="block text-gray-500 text-xs font-bold uppercase mb-2">Weapon Status</label>
                                <div class="grid grid-cols-2 gap-2">
                                    ${statusOptions.map(opt => `
                                        <button onclick="app.updateMdtDraft('${weapon.id}', 'status', '${opt}', true)"
                                            class="px-2 py-2 text-xs font-bold rounded border transition-all ${weapon.status === opt
                        ? 'bg-blue-600 border-blue-500 text-white shadow'
                        : 'bg-slate-900 border-slate-700 text-gray-400 hover:border-gray-500'}">
                                            ${opt}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>

                            ${generateInput('Date of Issue', 'issueDate', 'text', 'YYYY-MM-DD')}
                        </div>

                        <!-- Right Column: Details Form -->
                        <div class="col-span-8 overflow-y-auto pr-2">
                            <div class="bg-slate-900/50 border border-slate-700 rounded-lg p-6 space-y-4">
                                ${generateInput('Weapon Name / Model', 'make', 'text', 'Pistol .50')}
                                ${generateInput('Serial Number', 'id', 'text', 'XS-992-MM')}
                                ${generateInput('Registered Owner', 'owner', 'text', 'Citizen Name')}

                                <!-- Notes -->
                                <div>
                                    <label class="block text-gray-500 text-xs font-bold uppercase mb-1">Notes</label>
                                    <textarea rows="6" 
                                        class="w-full bg-slate-800 border border-slate-700 rounded p-3 text-white focus:border-blue-500 transition-colors placeholder-gray-600"
                                        placeholder="Enter additional details..."
                                        oninput="app.updateMdtDraft('${weapon.id}', 'notes', this.value)">${weapon.notes || ''}</textarea>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
                `;
            },

            renderWeaponDetail(weapon) {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                const statusColors = {
                    'Valid': 'bg-green-600',
                    'Stolen': 'bg-red-600',
                    'Missing': 'bg-orange-600',
                    'Broken': 'bg-gray-600',
                    'Evidence': 'bg-purple-600'
                };
                const badgeColor = statusColors[weapon.status] || 'bg-gray-600';

                // Helper for fields
                const field = (label, val, full = false) => `
                    <div class="${full ? 'col-span-2' : ''}">
                        <div class="text-blue-400 text-xs font-bold uppercase tracking-widest">${label}</div>
                        <div class="text-white text-lg font-mono mt-1">${val || '-'}</div>
                    </div>
                `;

                detailContent.innerHTML = `
                <div class="flex flex-col h-[calc(100vh-48px)] overflow-y-auto relative z-10 p-2">
                    <!-- Header -->
                    <div class="flex items-start justify-between pb-6 mb-6 border-b-2 border-slate-800">
                        <div class="flex items-center space-x-6">
                            <div class="w-24 h-16 bg-slate-800 rounded flex items-center justify-center overflow-hidden border border-slate-700 shadow-lg">
                                <i class="fas fa-gun text-3xl text-slate-600"></i>
                            </div>
                            <div>
                                <h1 class="text-4xl font-black text-white uppercase tracking-tight">${weapon.make || 'Unknown Weapon'}</h1>
                                <div class="flex items-center gap-3 mt-1">
                                    <span class="text-lg text-gray-400 font-mono bg-slate-900 px-2 py-0.5 rounded border border-slate-700">${weapon.id || 'NO SERIAL'}</span>
                                    <span class="px-2 py-0.5 text-xs font-bold rounded uppercase ${badgeColor} text-white shadow-sm">${weapon.status || 'Unknown'}</span>
                                </div>
                            </div>
                        </div>
                        <button onclick="app.toggleMdtEditMode('${weapon.id}')" class="bg-slate-800 hover:bg-blue-900 text-blue-400 hover:text-white px-4 py-2 rounded text-xs font-bold uppercase transition-all flex items-center gap-2 border border-slate-700 hover:border-blue-500">
                            <i class="fas fa-edit"></i> Edit Weapon
                        </button>
                    </div>

                    <!-- Content Grid -->
                    <div class="grid grid-cols-12 gap-8">
                        <!-- Left Info Panel -->
                        <div class="col-span-8 space-y-6">
                            <div class="bg-slate-900/50 border border-slate-800 rounded-lg p-6 shadow-xl">
                                <h3 class="text-gray-500 font-bold uppercase text-sm mb-4 border-b border-slate-800 pb-2">Registration Details</h3>
                                <div class="grid grid-cols-2 gap-y-6 gap-x-8">
                                    ${field('Owner', weapon.owner, true)}
                                    ${field('Serial Number', weapon.id)}
                                    ${field('Date of Issue', weapon.issueDate || 'Unknown')}
                                </div>
                            </div>

                            <div class="bg-slate-900/50 border border-slate-800 rounded-lg p-6 shadow-xl">
                                <h3 class="text-gray-500 font-bold uppercase text-sm mb-4 border-b border-slate-800 pb-2">Officer Notes / Flags</h3>
                                <p class="text-gray-300 font-mono text-sm leading-relaxed whitespace-pre-wrap">${weapon.notes || 'No notes filed.'}</p>
                            </div>
                        </div>

                        <!-- Right Stats/Activity Panel -->
                        <div class="col-span-4 space-y-4">
                             <div class="bg-slate-800/30 border border-slate-700/50 rounded p-4">
                                <div class="text-xs text-gray-500 uppercase font-bold mb-2">History</div>
                                <div class="text-xs text-gray-400 italic">No history recorded.</div>
                             </div>
                        </div>
                    </div>
                </div>
                `;
            },


            renderGenericDetail(navType, selectedItem) {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                let title = selectedItem.name || selectedItem.make || selectedItem.type;
                let headerIcon = navType === 'profiles' ? 'fa-user-tag' : navType === 'vehicles' ? 'fa-car' : 'fa-gun';
                let badgeContent = `<span class="px-3 py-1 text-sm font-bold rounded bg-red-700">${selectedItem.status}</span>`;
                let mainContent = '<p class="text-center text-gray-500">Details for this category not fully defined.</p>';

                const detailCardClass = "bg-gray-900 border border-blue-700/30 p-6 rounded-lg shadow-xl shadow-gray-900/50";
                const detailLabelClass = "text-blue-400 text-sm font-semibold uppercase tracking-widest";
                const detailValueClass = "text-white text-base mt-1 font-mono";

                const generateField = (label, value, isFullWidth = false) => `
            <div class="${isFullWidth ? 'col-span-2' : ''}">
                    <p class="${detailLabelClass}">${label}</p>
                    <p class="${detailValueClass}">${value}</p>
                </div>
            `;

                if (navType === 'profiles') {
                    title = selectedItem.name;
                    headerIcon = 'fa-user-tag';
                    mainContent = `
            <h3 class="text-xl text-blue-400 font-semibold mb-4 border-b border-blue-700/50 pb-2">PERSONAL DATA</h3>
                <div class="grid grid-cols-2 gap-8">
                    ${generateField('Citizen ID', selectedItem.id)}
                    ${generateField('Date of Birth', selectedItem.dob)}
                    ${generateField('Current Address', selectedItem.address, true)}
                    ${generateField('Affiliations', selectedItem.affiliations && selectedItem.affiliations.length > 0 ? selectedItem.affiliations.join(', ') : 'None', true)}
                    <div class="col-span-2 mt-6 border-t border-gray-700 pt-6">
                        <p class="${detailLabelClass}">Officer Notes</p>
                        <p class="text-gray-300 text-base mt-2 bg-gray-950/70 p-4 rounded-lg border border-gray-700/50">${selectedItem.notes}</p>
                    </div>
                </div>
        `;
                } else if (navType === 'vehicles') {
                    title = `${selectedItem.make} ${selectedItem.model}`;
                    headerIcon = 'fa-car';
                    mainContent = `
            <h3 class="text-xl text-blue-400 font-semibold mb-4 border-b border-blue-700/50 pb-2">VEHICLE DATA</h3>
                <div class="grid grid-cols-2 gap-8">
                    ${generateField('License Plate', selectedItem.id)}
                    ${generateField('Color', selectedItem.color)}
                    ${generateField('Owner', selectedItem.owner, true)}
                    <div class="col-span-2 mt-6 border-t border-gray-700 pt-6">
                        <p class="${detailLabelClass}">Notes</p>
                        <p class="text-gray-300 text-base mt-2 bg-gray-950/70 p-4 rounded-lg border border-gray-700/50">${selectedItem.notes}</p>
                    </div>
                </div>
        `;
                } else if (navType === 'weapons') {
                    // Simple weapon view
                    title = `${selectedItem.type} (${selectedItem.caliber})`;
                    headerIcon = 'fa-gun';
                    mainContent = `
            <h3 class="text-xl text-blue-400 font-semibold mb-4 border-b border-blue-700/50 pb-2">WEAPON REGISTRY</h3>
                <div class="grid grid-cols-2 gap-8">
                    ${generateField('Serial Number', selectedItem.id)}
                    ${generateField('Owner', selectedItem.owner)}
                    ${generateField('Last Seen', selectedItem.last_seen)}
                    <div class="col-span-2 mt-6 border-t border-gray-700 pt-6">
                        <p class="${detailLabelClass}">Notes</p>
                        <p class="text-gray-300 text-base mt-2 bg-gray-950/70 p-4 rounded-lg border border-gray-700/50">${selectedItem.notes}</p>
                    </div>
                </div>
        `;
                }

                detailContent.innerHTML = `
            <div class="flex flex-col h-[calc(100vh-48px)] overflow-y-auto relative z-10">
                    <div class="flex items-start justify-between pb-4 mb-6 border-b-2 border-blue-700/50">
                        <div class="flex items-center space-x-4">
                            <i class="fas ${headerIcon} text-5xl text-blue-500"></i>
                            <div>
                                <h1 class="text-4xl font-extrabold text-white">${title}</h1>
                                <p class="text-lg text-gray-400 capitalize">${navType} Record File</p>
                            </div>
                        </div>
                        <div class="pt-2">${badgeContent}</div>
                    </div>

                    <div class="${detailCardClass} space-y-4">
                        ${mainContent}
                    </div>
                </div>
            `;
            },

            createMdtRecord() {
                const navType = this.state.mdt.activeNav;

                if (navType === 'profiles') {
                    // Sequential ID Generation
                    const existingIds = this.state.mdt.data.profiles
                        .map(p => Number(p.id))
                        .filter(n => !isNaN(n));

                    const maxId = existingIds.length > 0 ? Math.max(...existingIds) : 10000;
                    const nextCid = maxId + 1;

                    const newProfile = {
                        id: nextCid,
                        cid: nextCid,
                        name: 'New Citizen',
                        dob: '2000-01-01',
                        nationality: 'San Andreas',
                        phone: '',
                        address: '',
                        image: '',
                        isNew: true,
                        status: 'CIVILIAN',
                        licenses: { car: false, bike: false, truck: false, pilot: false, weapons: false, hunting: false, fishing: false },
                        tags: ['New Record'],
                        images: [],
                        notes: ''
                    };
                    this.state.mdt.data.profiles.unshift(newProfile);
                    this.setActiveItem(nextCid);
                    return;
                }

                if (navType === 'vehicles') {
                    const tempId = 'TEMP-' + Date.now();
                    const newVehicle = {
                        id: tempId,
                        plate: '',
                        make: 'New Vehicle',
                        model: '',
                        color: 'Unknown',
                        owner: '',
                        image: '',
                        status: 'Valid',
                        notes: '',
                        isNew: true,
                        timestamp: Date.now()
                    };
                    this.state.mdt.data.vehicles.unshift(newVehicle);
                    this.setActiveItem(tempId);
                    return;
                }

                if (navType === 'weapons') {
                    const tempId = 'WEAP-' + Math.floor(Date.now() / 1000).toString().slice(-4);
                    const newWeapon = {
                        id: tempId,
                        make: 'New Weapon',
                        type: 'Handgun',
                        caliber: '9mm',
                        owner: '',
                        status: 'Valid',
                        notes: '',
                        isNew: true,
                        timestamp: Date.now()
                    };
                    this.state.mdt.data.weapons.unshift(newWeapon);
                    this.setActiveItem(tempId);
                    return;
                }

                if (navType !== 'reports') return;

                // 1. Calculate Next Report Number (Robust)
                // Filter out any undefined/invalid reportNumbers just in case, then find max
                const existingNumbers = this.state.mdt.data.reports
                    .map(r => r.reportNumber)
                    .filter(n => typeof n === 'number' && !isNaN(n));

                const maxNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
                const nextReportNumber = maxNum + 1;

                // 2. Generate Temporary ID
                const newTempId = `TMP-${Date.now()}`;
                const nowStr = new Date().toISOString().split('T')[0];

                console.log(`[MDT] Creating Draft Report #${nextReportNumber} (ID: ${newTempId})`);

                // 3. Create Draft Object
                const newReport = {
                    id: newTempId,
                    reportNumber: nextReportNumber,
                    title: 'New Incident Report',
                    officer: this.state.currentUserUnit ? this.state.currentUserUnit.name : 'Unknown',
                    date: nowStr,
                    timestamp: Date.now(),
                    status: 'Draft',
                    severity: 'Medium',
                    narrative: '',
                    location: 'Current Location',
                    type: 'INCIDENT',
                    isNew: true, // Flags it as editable
                    charges: [],
                    images: [],
                    officersInvolved: [],
                    personsInvolved: [],
                    vehiclesInvolved: [],
                    linkedReports: []
                };

                // 4. Update State
                // Add to TOP of list
                this.state.mdt.data.reports.unshift(newReport);

                // 5. Select It
                this.setActiveItem(newTempId);

                // 6. Refresh View
                this.renderMdt();
            },

            toggleMdtEditMode(id) {
                const navType = this.state.mdt.activeNav;
                const item = this.findMdtItem(navType, id);
                if (!item) return;
                item.isNew = true;
                this.renderMdt();
            },

            saveMdtRecord(id, stopEditing = false) {
                console.log(`[MDT] Saving Record ID: ${id}, StopEditing: ${stopEditing} `);

                // 1. Find the report (by ID conversion)
                // 1. Find the Item and Context
                const navType = this.state.mdt.activeNav;
                const item = this.findMdtItem(navType, id);

                if (!item) {
                    console.error('[MDT] Save failed: Item not found');
                    return;
                }

                // Initial Active ID Logic (Moved to top to prevent ReferenceError)
                let activeId = String(item.id);

                // 2. Profile Saving Logic
                if (navType === 'profiles') {
                    if (stopEditing) {
                        item.isNew = false;
                        this.showInfoModal('Profile Saved');
                    }
                } else if (navType === 'vehicles') {
                    if (stopEditing) {
                        item.isNew = false;
                        // Update ID to Plate if it was a temp ID
                        if (item.plate && String(item.id).startsWith('TEMP-')) {
                            item.id = item.plate.toUpperCase();
                            activeId = item.id; // Correct the local var for subsequent setActiveItem
                        }
                        this.showInfoModal('Vehicle Saved');
                    }
                } else {
                    // This 'else' block was part of the original instruction, but it seems to be a partial line.
                    // The original code had `this.renderMdt(); // Refresh` and `return;` inside the profiles block.
                    // To maintain similar behavior for profiles and vehicles, we'll place renderMdt() after this conditional block.
                }
                this.renderMdt(); // Refresh
                if (navType === 'profiles' || navType === 'vehicles') {
                    // Ensure we set the potentially new ID as active for vehicles
                    if (navType === 'vehicles') this.setActiveItem(activeId);
                    return; // Exit if it's a profile or vehicle save
                }

                // 3. Report Saving Logic (Existing)
                // Data Synchronization (DOM -> Object) for Reports
                const titleInput = document.getElementById('report-title-input');
                const summaryInput = document.getElementById('report-summary-input');
                if (titleInput) item.title = titleInput.value;
                if (summaryInput) item.narrative = summaryInput.value;

                // ID Transition Logic (Draft -> Review)
                // let activeId = String(item.id); // MOVED UP
                const isTemp = activeId.startsWith('TMP-');

                if (stopEditing) {
                    // Finalizing the report
                    if (isTemp) {
                        // Swap TMP ID to Permanent Report Number
                        const permId = String(item.reportNumber);
                        item.id = permId;
                        activeId = permId;
                        this.addLog(`Report finalized as #${permId}`);
                    }

                    item.status = 'PENDING REVIEW';
                    item.isNew = false; // Exits edit mode
                    this.showInfoModal('Report Saved & Submitted');
                } else {
                    // Just saving draft
                    item.status = 'Draft';
                    this.showInfoModal('Draft Saved');
                }

                item.timestamp = Date.now();

                // 4. Update Global State
                // Force active ID update immediately to prevent desync
                this.state.mdt.activeItemId = activeId;

                // Sort reports by newest
                this.state.mdt.data.reports.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

                // 5. Hard Re-render
                // We call setActiveItem to ensure the list and detail views both refresh correctly with the new ID
                this.setActiveItem(activeId);
            },

            deleteReport(reportId) {
                this.showConfirmModal('Are you sure you want to delete this report? This action cannot be undone.', () => {
                    const index = this.state.mdt.data.reports.findIndex(r => String(r.id) === String(reportId));
                    if (index !== -1) {
                        this.state.mdt.data.reports.splice(index, 1);
                        const newActiveItem = this.state.mdt.data.reports[0];
                        this.state.mdt.activeItemId = newActiveItem ? newActiveItem.id : null;
                        this.renderMdt();
                    }
                });
            },


            renderSavedReportDetail(report) {
                // STATUS COLORS
                const statusColors = {
                    'DRAFT': 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50',
                    'FILED': 'bg-green-500/20 text-green-500 border-green-500/50',
                    'CLOSED': 'bg-red-500/20 text-red-500 border-red-500/50',
                    'ARCHIVED': 'bg-gray-500/20 text-gray-500 border-gray-500/50'
                };
                const statusColor = statusColors[report.status] || statusColors['DRAFT'];

                // DATA SEGREGATION
                const criminals = (report.personsInvolved || []).filter(p => p.role === 'Criminal');
                const civilians = (report.personsInvolved || []).filter(p => p.role !== 'Criminal');

                return `
            <div class="flex flex-col min-h-full p-6 max-w-7xl mx-auto w-full">

                    <!-- Header -->
                    <div class="flex justify-between items-start mb-8 border-b border-gray-700/50 pb-6">
                        <div>
                            <div class="flex items-center gap-4 mb-2">
                                <span class="px-3 py-1 text-xs font-bold border rounded uppercase tracking-wider ${statusColor}">
                                    ${report.type}
                                </span>
                                <span class="text-gray-500 text-2xl font-mono font-bold tracking-widest">#${report.reportNumber}</span>
                            </div>
                            <h1 class="text-4xl font-black text-white uppercase tracking-tight mb-2">${report.title}</h1>
                            <div class="text-xl text-gray-400 font-light italic">${report.subtitle || ''}</div>
                            
                            <div class="mt-4 flex items-center space-x-6 text-sm text-gray-500 font-medium">
                                <span class="flex items-center gap-2"><i class="far fa-calendar-alt text-blue-500"></i> ${new Date(report.timestamp).toLocaleString()}</span>
                                <span class="flex items-center gap-2"><i class="fas fa-map-marker-alt text-red-500"></i> ${report.location}</span>
                                <span class="flex items-center gap-2"><i class="fas fa-user-shield text-gray-400"></i> Officer ${report.officer}</span>
                            </div>
                        </div>
                        <div class="flex space-x-3">
                             <button onclick="app.toggleMdtEditMode('${report.id}')" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold uppercase rounded shadow-lg shadow-blue-900/20 transition-all flex items-center gap-2">
                                <i class="fas fa-edit"></i> Edit Report
                            </button>
                             <button onclick="app.showDeleteConfirmation('${report.id}')" class="px-5 py-2.5 bg-gray-800 hover:bg-red-900/80 text-gray-400 hover:text-white text-sm font-bold uppercase rounded border border-gray-700 hover:border-red-500/50 transition-all flex items-center gap-2">
                                <i class="fas fa-trash"></i> Delete
                            </button>
                        </div>
                    </div>

                    <!--Narrative -->
                    <div class="bg-slate-900/50 border border-slate-700/50 p-8 rounded-xl shadow-lg mb-8 backdrop-blur-sm">
                        <div class="flex items-center gap-3 mb-4 border-b border-slate-700/50 pb-2">
                            <i class="fas fa-align-left text-blue-500"></i>
                            <h2 class="text-gray-100 text-sm font-bold uppercase tracking-widest">Incident Narrative</h2>
                        </div>
                        <div class="text-gray-300 leading-relaxed text-base whitespace-pre-wrap font-sans">${report.narrative || '<span class="italic text-gray-600">No narrative provided.</span>'}</div>
                    </div>

                    <!--Evidence Images Grid-- >
            ${(report.images && report.images.length > 0) ? `
                    <div class="mb-8">
                        <h3 class="text-gray-400 font-bold uppercase text-xs mb-3 tracking-widest">Attached Evidence</h3>
                        <div class="flex flex-wrap gap-4">
                             ${report.images.map(img => `
                                <div class="relative group h-32 w-48 rounded-lg overflow-hidden border border-gray-700 shadow bg-black cursor-pointer" onclick="app.openLightbox('${img}')">
                                    <img src="${img}" class="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" alt="Evidence">
                                    <div class="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    ` : ''
                    }

                    <div class="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-8">
                        
                        <!-- LEFT: Officers (2 Column Grid) -->
                        <div class="bg-slate-900/50 border border-slate-700/50 p-5 rounded-xl">
                            <h3 class="text-blue-400 font-bold uppercase text-xs mb-4 flex items-center gap-2 tracking-widest">
                                <i class="fas fa-shield-alt"></i> Officers Involved
                            </h3>
                            ${(report.officersInvolved || []).length === 0 ? '<div class="text-gray-600 italic text-sm">No officers listed.</div>' : `
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    ${report.officersInvolved.map(off => `
                                        <div class="bg-slate-800/50 border border-slate-700/50 p-3 rounded flex items-center gap-3">
                                            <div class="w-8 h-8 rounded bg-slate-700 flex items-center justify-center text-slate-400 font-bold text-xs">${off.callsign || 'PO'}</div>
                                            <div>
                                                <div class="text-gray-200 font-bold text-sm">${off.name}</div>
                                                <div class="text-xs text-blue-500 font-mono">Officer</div>
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            `}
                        </div>

                        <!-- RIGHT: Civilians & Vehicles -->
                        <div class="space-y-6">
                            <!-- Civilians -->
                            <div class="bg-slate-900/50 border border-slate-700/50 p-5 rounded-xl">
                                <h3 class="text-green-400 font-bold uppercase text-xs mb-4 flex items-center gap-2 tracking-widest">
                                    <i class="fas fa-users"></i> Victims & Witnesses
                                </h3>
                                 ${civilians.length === 0 ? '<div class="text-gray-600 italic text-sm">No civilians listed.</div>' : `
                                    <div class="space-y-2">
                                        ${civilians.map(civ => `
                                            <div class="flex justify-between items-center bg-slate-800/30 p-2 rounded border border-slate-700/30">
                                                <span class="text-gray-300 font-medium text-sm">${civ.name}</span>
                                                <span class="text-xs bg-slate-800 text-gray-500 px-2 py-1 rounded uppercase">${civ.role}</span>
                                            </div>
                                        `).join('')}
                                    </div>
                                `}
                            </div>
                             <!-- Vehicles -->
                            <div class="bg-slate-900/50 border border-slate-700/50 p-5 rounded-xl">
                                <h3 class="text-yellow-400 font-bold uppercase text-xs mb-4 flex items-center gap-2 tracking-widest">
                                    <i class="fas fa-car"></i> Vehicles Involved
                                </h3>
                                 ${report.vehiclesInvolved.length === 0 ? '<div class="text-gray-600 italic text-sm">No vehicles listed.</div>' : `
                                    <div class="space-y-2">
                                        ${report.vehiclesInvolved.map(veh => `
                                            <div class="flex justify-between items-center bg-slate-800/30 p-2 rounded border border-slate-700/30">
                                                <div class="flex items-center gap-3">
                                                    <i class="fas fa-car-side text-gray-500"></i>
                                                    <span class="text-gray-300 font-medium text-sm">${veh.plate}</span>
                                                </div>
                                                <span class="text-xs text-gray-500">${veh.model || 'Unknown Model'}</span>
                                            </div>
                                        `).join('')}
                                    </div>
                                `}
                            </div>
                        </div>
                    </div>
                    
                    <!--CRIMINALS READ - ONLY SECTION-- >
            ${criminals.length > 0 ? `
                        <div class="mb-6">
                            <h3 class="text-red-500 font-bold uppercase text-sm mb-4 tracking-widest border-b border-red-900/30 pb-2">
                                <i class="fas fa-gavel mr-2"></i> Criminal Processing Record
                            </h3>
                            ${this.renderChargesReadOnly(report)}
                        </div>
                    ` : ''
                    }
                    
                </div >
            `;
            },

            renderChargesReadOnly(report) {
                const criminals = (report.personsInvolved || []).filter(p => p.role === 'Criminal');
                if (criminals.length === 0) return '<div class="text-gray-500 italic">No criminals processed.</div>';

                return criminals.map(crim => {
                    const charges = (report.charges || []).filter(c => String(c.criminalCid) === String(crim.cid));

                    // Calculate totals (re-calc for display)
                    const totalMonths = charges.reduce((acc, c) => acc + (c.guilty ? parseInt(c.jail_time) : 0), 0);
                    const totalFine = charges.reduce((acc, c) => acc + (c.fined ? c.fine : 0), 0);
                    const reductions = crim.reductions || { months: 0, fine: 0 };
                    const finalMonths = Math.round(totalMonths * (1 - (reductions.months || 0) / 100));
                    const finalFine = Math.round(totalFine * (1 - (reductions.fine || 0) / 100));

                    if (charges.length === 0) return `< div class="mb-4 pl-4 border-l-2 border-slate-700" ><div class="font-bold text-gray-400">${crim.name}</div><div class="text-sm italic text-gray-600">No charges filed</div></div > `;

                    return `
            < div class="bg-gray-900 border border-gray-700/50 rounded-lg p-5 mb-6 shadow-lg opacity-90" >
                        < !--Header-->
                        <div class="flex justify-between items-center mb-4 border-b border-gray-700/50 pb-3">
                            <div class="flex items-center gap-3">
                                <span class="bg-red-500/20 text-red-500 text-xs px-2 py-1 rounded font-bold uppercase">Criminal</span>
                                <span class="text-lg font-bold text-gray-200 uppercase">${crim.name}</span>
                            </div>
                            <div class="text-xs text-gray-500 font-mono">CID: ${crim.cid}</div>
                        </div>

                        <!--Charge Grid-- >
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">

                <!-- Ledger -->
                <div class="lg:col-span-2">
                    <div class="bg-slate-800/30 rounded border border-slate-700/50 overflow-hidden mb-2">
                        <div class="grid grid-cols-12 gap-2 text-[10px] font-bold text-slate-500 uppercase px-3 py-2 border-b border-slate-700/30 bg-slate-800/50">
                            <div class="col-span-6">Charge</div>
                            <div class="col-span-2 text-center">Sentence</div>
                            <div class="col-span-2 text-center">Fine</div>
                            <div class="col-span-2 text-center">Status</div>
                        </div>
                        <div class="p-1 space-y-1">
                            ${charges.map(c => `
                                            <div class="grid grid-cols-12 gap-2 items-center p-2 rounded ${c.guilty ? 'bg-slate-800/20' : 'bg-red-900/10 opacity-50'}">
                                                <div class="col-span-6 font-medium text-xs text-slate-300 truncate">${c.title}</div>
                                                <div class="col-span-2 text-center text-xs font-mono text-slate-400">${c.jail_time}m</div>
                                                <div class="col-span-2 text-center text-xs font-mono text-slate-400">$${c.fine}</div>
                                                <div class="col-span-2 text-center">
                                                    ${c.guilty
                            ? '<span class="text-[10px] text-green-500 font-bold uppercase">GUILTY</span>'
                            : '<span class="text-[10px] text-red-500 font-bold uppercase">DROPPED</span>'}
                                                </div>
                                            </div>
                                        `).join('')}
                        </div>
                    </div>
                </div>

                <!-- Summary Card (Read Only) -->
                <div class="bg-black/40 border border-slate-700/50 rounded-lg p-4">
                    <h4 class="text-blue-400 font-bold uppercase text-[10px] tracking-widest mb-3">Sentence Summary</h4>
                    <div class="space-y-3">
                        <div class="flex justify-between items-center border-b border-slate-800 pb-2">
                            <span class="text-gray-500 text-xs">Jail Reduction</span>
                            <span class="text-yellow-500 font-mono text-xs">${reductions.months}%</span>
                        </div>
                        <div class="flex justify-between items-center border-b border-slate-800 pb-2">
                            <span class="text-gray-500 text-xs">Fine Reduction</span>
                            <span class="text-green-500 font-mono text-xs">${reductions.fine}%</span>
                        </div>
                        <div class="pt-2 grid grid-cols-2 gap-2">
                            <div class="bg-gray-800/50 p-2 rounded text-center">
                                <div class="text-[10px] text-gray-500 uppercase">Total Time</div>
                                <div class="text-xl font-bold text-yellow-500 font-mono">${finalMonths}m</div>
                            </div>
                            <div class="bg-gray-800/50 p-2 rounded text-center">
                                <div class="text-[10px] text-gray-500 uppercase">Total Fine</div>
                                <div class="text-xl font-bold text-green-500 font-mono">$${finalFine}</div>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
                     </div >
            `;
                }).join('');
            },

            renderNewReportForm(report) {
                const detailContent = document.getElementById('mdt-detail-content');
                if (!detailContent) return;

                // Segregate Persons
                const criminals = (report.personsInvolved || []).filter(p => p.role === 'Criminal');
                const civilians = (report.personsInvolved || []).filter(p => p.role !== 'Criminal');

                // Helper for Right-Column Lists
                const renderRightList = (title, items, type, addOnClick) => {
                    return `
            <div class="mb-2 bg-slate-900 border border-slate-700 rounded-lg overflow-hidden">
                            <div class="flex justify-between items-center p-3 bg-slate-800 border-b border-slate-700">
                                <h4 class="font-bold text-sm text-gray-100 uppercase tracking-wider">${title}</h4>
                                <button onclick="${addOnClick}" class="bg-blue-900 hover:bg-blue-800 text-blue-200 text-xs font-bold px-3 py-1 rounded transition-colors uppercase">
                                    ADD
                                </button>
                            </div>
                            <div class="p-2">
                                ${(items || []).length === 0
                            ? '<div class="text-xs text-gray-600 italic text-center py-2">No items added</div>'
                            : (items || []).map((item, idx) => `
                                        <div class="flex justify-between items-center bg-slate-800/50 p-2 mb-1 rounded border border-slate-700/50">
                                            <div class="text-sm font-medium text-gray-300">
                                                ${item.make ? `${item.make} ${item.model} [${item.plate}]` : (item.name || item.plate || item.reportNumber)}
                                            </div>
                                            <i onclick="app.removeMdtEntity('${report.id}', '${type}', ${idx})" class="fas fa-times text-red-500/50 hover:text-red-500 cursor-pointer"></i>
                                        </div>
                                    `).join('')}
                            </div>
                        </div>
            `;
                };

                detailContent.innerHTML = `
            <div class="flex flex-col min-h-full relative z-10 w-full max-w-7xl mx-auto p-4">
                    
                    < !--Top Bar-- >
                    <div class="flex justify-between items-center mb-6 pb-4 border-b border-slate-700">
                        <div class="flex items-center space-x-4">
                            <h1 class="text-3xl font-black text-white uppercase tracking-tight">Report ${report.reportNumber}</h1>
                            <span class="px-2 py-0.5 bg-yellow-600/20 text-yellow-500 text-xs font-bold rounded border border-yellow-600/30 uppercase">Draft Editing</span>
                        </div>
                        <div class="flex space-x-2">
                             <button onclick="app.saveMdtRecord('${report.id}', false)" class="px-4 py-1.5 bg-slate-700 hover:bg-green-700 text-white text-sm font-bold rounded uppercase transition-colors">
                                Save Changes
                            </button>
                             <button onclick="app.saveMdtRecord('${report.id}', true)" class="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-gray-300 text-sm font-bold rounded uppercase transition-colors">
                                Save & Stop Editing
                            </button>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        
                        <!-- LEFT COLUMN (Main Info) -->
                        <div class="lg:col-span-7 flex flex-col gap-4">
                            
                            <!-- Type Selection -->
                            <div class="bg-slate-900 border border-slate-700 p-4 rounded-lg">
                                <label class="block text-gray-400 text-xs font-bold uppercase mb-2">Report Type:</label>
                                <div class="flex flex-wrap gap-2">
                                    ${['INCIDENT', 'WARRANT', 'BOLO', 'REPORT', 'DOC', 'STATE IMPOUND'].map(t => `
                                        <button onclick="app.changeReportType('${report.id}', '${t}')" 
                                            class="px-3 py-1 text-xs font-bold border rounded transition-all ${report.type === t
                        ? 'bg-transparent text-white border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                        : 'bg-slate-800 text-gray-500 border-slate-700 hover:bg-slate-700 hover:text-gray-300'}">
                                            ${t}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>

                            <!-- Title / Subtitle -->
                            <div class="bg-slate-900 border border-slate-700 p-4 rounded-lg space-y-3">
                                <input type="text" id="report-title-input" value="${report.title}" placeholder="Title (Name or Vehicle)" 
                                    class="w-full bg-slate-800/50 border border-slate-700 rounded p-3 text-white placeholder-gray-600 focus:border-blue-500 transition-colors font-medium"
                                    oninput="app.updateMdtDraft('${report.id}', 'title', this.value)">
                                
                                <input type="text" value="${report.subtitle || ''}" placeholder="Subtitle (Charge or Description)" 
                                    class="w-full bg-slate-800/50 border border-slate-700 rounded p-3 text-white placeholder-gray-600 focus:border-blue-500 transition-colors font-medium"
                                    oninput="app.updateMdtDraft('${report.id}', 'subtitle', this.value)">
                            </div>

                            <!-- Images -->
                            <div class="bg-slate-900 border border-slate-700 rounded-lg overflow-hidden">
                                <div class="flex justify-between items-center p-2 bg-slate-800 border-b border-slate-700">
                                    <span class="text-xs font-bold text-gray-400 uppercase">Evidence / Images</span>
                                    <button onclick="app.showImageInputModal('${report.id}')" class="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1 rounded transition-colors shadow">ADD IMAGES</button>
                                </div>
                                <div class="p-4 bg-slate-900/50 min-h-[120px] flex flex-wrap gap-2 justify-center items-center border-dashed border-2 border-slate-800 m-2 rounded">
                                    ${(report.images && report.images.length > 0) ? report.images.map((img, idx) => `
                                        <div class="relative group w-24 h-24 rounded overflow-hidden border border-slate-600 shadow-sm bg-black">
                                            <img src="${img}" class="w-full h-full object-cover transition-transform group-hover:scale-110" alt="Evidence">
                                            <div class="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onclick="app.removeReportImage('${report.id}', ${idx})" class="text-white hover:text-red-400 text-lg"><i class="fas fa-trash"></i></button>
                                            </div>
                                        </div>
                                    `).join('') : '<span class="text-gray-600 text-xs italic">No Images Attached</span>'}
                                </div>
                            </div>

                            <!-- Summary -->
                            <div class="bg-slate-900 border border-slate-700 p-4 rounded-lg flex-grow flex flex-col">
                                <label class="block text-gray-100 font-bold uppercase text-sm mb-2 border-l-4 border-white pl-2">Summary</label>
                                <textarea id="report-summary-input" rows="12" placeholder="[Insert Incident Summary Here]"
                                    class="w-full h-full bg-transparent border-none text-gray-300 placeholder-gray-600 focus:ring-0 resize-none font-mono text-sm leading-relaxed"
                                    oninput="app.updateMdtDraft('${report.id}', 'narrative', this.value)">${report.narrative || ''}</textarea>
                            </div>

                        </div>

                        <!-- RIGHT COLUMN (Lists) -->
                        <div class="lg:col-span-5 flex flex-col gap-2">
                            ${renderRightList('Officers Involved', report.officersInvolved, 'officersInvolved', `app.showMdtEntityModal('${report.id}', 'officer', 'Add Officer', 'Officer')`)}
                            
                            ${renderRightList('Victims / Witnesses / Civilians Involved', civilians, 'personsInvolved', `app.showMdtEntityModal('${report.id}', 'person', 'Add Person', 'Role', 'Witness')`)}
                            
                            ${renderRightList('Vehicles Involved', report.vehiclesInvolved, 'vehiclesInvolved', `app.showMdtEntityModal('${report.id}', 'vehicle', 'Add Vehicle', 'Vehicle')`)}
                            
                            <!-- Placeholder: Linked Reports -->
                            ${renderRightList('Linked Reports', report.linkedReports || [], 'linkedReports', `app.showInfoModal('Feature coming soon')`)}
                            
                            <!-- Criminals (Filtered from persons) -->
                             ${renderRightList('Criminals Involved', criminals, 'personsInvolved', `app.showMdtEntityModal('${report.id}', 'person', 'Add Person (Criminal)', 'Criminal', 'Criminal')`)}

                            <!-- Criminal Processing Section (Moved to Sidebar) -->
                            ${criminals.length > 0 ? `
                            <div class="mt-2 bg-slate-900 border border-slate-700 p-4 rounded-lg">
                                <div class="flex justify-between items-center mb-2 border-b border-slate-700 pb-2">
                                    <h3 class="text-sm font-bold text-white uppercase tracking-wider">Criminal Processing</h3>
                                </div>
                                 ${this.renderCriminalsSection(report)}
                            </div>
                            ` : ''}

                            <!-- Placeholder: Linked Items -->
                          <div class="col-span-1 border-b border-gray-700 pb-2 mb-2 font-bold text-gray-400 text-xs uppercase tracking-wider">ENTITIES & EVIDENCE</div>

                             <!-- Vehicles -->
                             ${renderRightList('Vehicles Involved', report.vehiclesInvolved, 'vehicle', `app.showMdtEntityModal('${report.id}', 'vehicle', 'Add Vehicle', 'Vehicle')`)}

                             <!-- Placeholder: Evidence -->
                             ${renderRightList('Evidence', [], 'evidence', `app.showInfoModal('Feature coming soon')`)}

                        </div>

                    </div>
                </div>
        `;
            },

            renderCriminalsSection(report) {
                const criminals = (report.personsInvolved || []).filter(p => p.role === 'Criminal');
                if (criminals.length === 0) return '';

                return criminals.map((crim, crimIdx) => {
                    const charges = (report.charges || []).filter(c => String(c.criminalCid) === String(crim.cid));

                    // Calculate totals
                    const totalMonths = charges.reduce((acc, c) => acc + (c.guilty ? parseInt(c.jail_time) : 0), 0);
                    const totalFine = charges.reduce((acc, c) => acc + (c.fined ? c.fine : 0), 0);

                    const reductions = crim.reductions || { months: 0, fine: 0 };
                    const reductionMonthPct = reductions.months || 0;
                    const reductionFinePct = reductions.fine || 0;

                    const finalMonths = Math.round(totalMonths * (1 - reductionMonthPct / 100));
                    const finalFine = Math.round(totalFine * (1 - reductionFinePct / 100));

                    return `
            <div class="bg-gray-900 border border-gray-700/50 rounded-lg p-4 mb-4 shadow-lg">
                        
                        < !--Header & Add Charge-- >
                        <div class="flex justify-between items-center mb-4 pb-4 border-b border-gray-700/50">
                            <div class="flex items-center space-x-3">
                                <i class="far fa-user text-gray-400"></i>
                                <span class="text-lg font-bold text-white uppercase tracking-wide">${crim.name}</span>
                            </div>
                            <button onclick="app.showPenalCodeModal('${report.id}', '${crim.cid}')" 
                                class="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded uppercase shadow-lg transition-all flex items-center gap-2">
                                <i class="fas fa-plus"></i> ADD CHARGE
                            </button>
                        </div>

                        <!--CHARGE LEDGER-- >
                        <div class="mb-4 bg-gray-800/30 rounded border border-gray-700/50 overflow-hidden">
                            <div class="px-4 py-2 bg-gray-800/50 border-b border-gray-700/50">
                                <h3 class="text-blue-400 font-bold uppercase text-xs tracking-widest">CHARGE LEDGER</h3>
                            </div>
                            <!-- Table Header -->
                            <div class="grid grid-cols-12 gap-2 text-[10px] font-bold text-gray-500 uppercase px-4 py-2 border-b border-gray-700/30">
                                <div class="col-span-6">CHARGE / CODE</div>
                                <div class="col-span-1 text-center">TIME</div>
                                <div class="col-span-1 text-center">FINE</div>
                                <div class="col-span-2 text-center">FINED</div>
                                <div class="col-span-2 text-center">GUILTY</div>
                            </div>
                            <!-- Table Body -->
                            <div class="px-2 pb-2 space-y-1">
                                ${charges.length === 0 ? '<div class="text-center text-gray-600 italic py-4 text-xs">No charges recorded.</div>' : charges.map((c, idx) => `
                                    <div id="charge-row-${crim.cid}-${idx}" class="grid grid-cols-12 gap-2 items-center bg-gray-800/40 p-2 rounded hover:bg-gray-700/50 transition-colors border-l-2 ${c.guilty ? 'border-blue-500' : 'border-transparent'}">
                                        <div class="col-span-6 flex flex-col pl-1">
                                            <div class="text-gray-200 font-bold text-xs truncate">${c.title}</div>
                                        </div>
                                        <div class="col-span-1 text-center text-gray-400 font-mono text-xs">${c.jail_time}</div>
                                        <div class="col-span-1 text-center text-gray-400 font-mono text-xs">$${c.fine}</div>
                                        <div class="col-span-2 flex justify-center">
                                            <input type="checkbox" ${c.fined ? 'checked' : ''} 
                                                onchange="app.toggleChargeStatus('${report.id}', '${crim.cid}', ${idx}, 'fined')"
                                                class="rounded bg-gray-700 border-gray-600 text-blue-500 focus:ring-0 focus:ring-offset-0 cursor-pointer">
                                        </div>
                                        <div class="col-span-2 flex justify-center items-center gap-3">
                                            <input type="checkbox" ${c.guilty ? 'checked' : ''} 
                                                onchange="app.toggleChargeStatus('${report.id}', '${crim.cid}', ${idx}, 'guilty')"
                                                class="rounded bg-gray-700 border-gray-600 text-blue-500 focus:ring-0 focus:ring-offset-0 cursor-pointer">
                                            <button onclick="app.toggleCharge('${report.id}', '${crim.cid}', '${c.id}')" class="text-gray-600 hover:text-red-400 transition-colors">
                                                <i class="fas fa-times"></i>
                                            </button>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>

                        <!--LICENSE POINTS-- >
                        <div class="bg-gray-800/30 border border-gray-700/50 rounded p-3 mb-4 flex justify-between items-center px-4">
                            <span class="text-[10px] text-gray-400 uppercase font-bold tracking-widest">DRIVING LICENSE POINTS</span>
                            <div class="flex items-center space-x-6">
                                <span class="text-sm font-bold text-yellow-500">+0 Pts</span>
                                <span class="text-xs font-bold text-gray-500">New Total: <span class="text-gray-300">-5</span></span>
                            </div>
                        </div>

                        <!--REDUCTIONS -->
                        <div class="grid grid-cols-2 gap-4 mb-4">
                            <!-- Fine -->
                            <div class="bg-gray-800/30 border border-gray-700/50 rounded p-3">
                                <div class="flex justify-between items-center mb-2">
                                    <div class="text-[10px] text-gray-500 uppercase font-bold">FINE REDUCTION</div>
                                    <div class="text-green-500 font-bold text-xs" id="red-fine-val-${crim.cid}">${reductionFinePct}%</div>
                                </div>
                                <div class="mb-2 relative px-1">
                                    <input type="range" min="0" max="100" step="1" value="${reductionFinePct}"
                                        class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500 hover:accent-green-400 transition-all"
                                        oninput="app.updateReduction('${report.id}', '${crim.cid}', 'fine', this.value)">
                                    <div class="flex justify-between text-[10px] text-gray-600 font-mono mt-1 select-none">
                                        <span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span>
                                    </div>
                                </div>
                                <div class="text-center text-[10px] text-gray-500">Effective: <span class="text-gray-300" id="final-fine-${crim.cid}-prev">-$${Math.round(totalFine * (reductionFinePct / 100))}</span></div>
                            </div>
                             <!-- Time -->
                            <div class="bg-gray-800/30 border border-gray-700/50 rounded p-3">
                                <div class="flex justify-between items-center mb-2">
                                    <div class="text-[10px] text-gray-500 uppercase font-bold">JAIL REDUCTION</div>
                                    <div class="text-yellow-500 font-bold text-xs" id="red-months-val-${crim.cid}">${reductionMonthPct}%</div>
                                </div>
                                <div class="mb-2 relative px-1">
                                    <input type="range" min="0" max="100" step="1" value="${reductionMonthPct}"
                                        class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-yellow-500 hover:accent-yellow-400 transition-all"
                                        oninput="app.updateReduction('${report.id}', '${crim.cid}', 'months', this.value)">
                                    <div class="flex justify-between text-[10px] text-gray-600 font-mono mt-1 select-none">
                                        <span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span>
                                    </div>
                                </div>
                                <div class="text-center text-[10px] text-gray-500">Effective: <span class="text-gray-300" id="final-months-${crim.cid}-prev">-${Math.round(totalMonths * (reductionMonthPct / 100))}m</span></div>
                            </div>
                        </div>

                        <!--JUDGMENT SUMMARY-- >
            <div class="bg-gray-800/50 border border-blue-900/30 rounded-lg p-4 relative overflow-hidden">
                <div class="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 opacity-70"></div>
                <h4 class="text-blue-400 font-bold uppercase text-xs tracking-widest mb-4">JUDGMENT SUMMARY</h4>

                <div class="grid grid-cols-2 gap-4 mb-4">
                    <div class="bg-gray-900/80 p-3 rounded border border-gray-700/50">
                        <div class="flex items-center gap-2 mb-1">
                            <span class="text-green-500 text-xs"><i class="fas fa-dollar-sign"></i></span>
                            <span class="text-[10px] uppercase text-gray-500 font-bold">FINE DUE</span>
                        </div>
                        <div class="text-2xl font-mono font-bold text-green-400" id="final-fine-${crim.cid}">$${finalFine}</div>
                    </div>
                    <div class="bg-gray-900/80 p-3 rounded border border-gray-700/50">
                        <div class="flex items-center gap-2 mb-1">
                            <span class="text-yellow-500 text-xs"><i class="far fa-clock"></i></span>
                            <span class="text-[10px] uppercase text-gray-500 font-bold">JAIL TIME</span>
                        </div>
                        <div class="text-2xl font-mono font-bold text-yellow-400" id="final-months-${crim.cid}">${finalMonths}m</div>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <button onclick="app.toggleProcessed('${report.id}', '${crim.cid}', 'fine')"
                        class="py-2 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white text-[10px] font-bold uppercase rounded border border-gray-700 transition-all flex justify-center items-center gap-2 group ${crim.processed?.fine ? 'bg-green-900/40 border-green-500/50 text-green-400' : ''}">
                        <i class="far fa-check-circle ${crim.processed?.fine ? 'text-green-500' : 'group-hover:text-green-500'}"></i> FINE PROCESSED
                    </button>
                    <button onclick="app.toggleProcessed('${report.id}', '${crim.cid}', 'time')"
                        class="py-2 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white text-[10px] font-bold uppercase rounded border border-gray-700 transition-all flex justify-center items-center gap-2 group ${crim.processed?.time ? 'bg-yellow-900/40 border-yellow-500/50 text-yellow-400' : ''}">
                        <i class="far fa-check-circle ${crim.processed?.time ? 'text-yellow-500' : 'group-hover:text-yellow-500'}"></i> TIME PROCESSED
                    </button>
                </div>
            </div>

                    </div >
            `;
                }).join('');
            },


            updateReduction(reportId, criminalCid, type, value) {
                const report = this.findMdtItem('reports', reportId);
                const criminal = report.personsInvolved.find(p => String(p.cid) === String(criminalCid));

                if (criminal) {
                    if (!criminal.reductions) criminal.reductions = { months: 0, fine: 0 };
                    criminal.reductions[type] = parseInt(value) || 0;
                    this.renderMdt();
                }
            },

            toggleProcessed(reportId, criminalCid, type) {
                const report = this.findMdtItem('reports', reportId);
                const criminal = report.personsInvolved.find(p => String(p.cid) === String(criminalCid));
                if (criminal) {
                    if (!criminal.processed) criminal.processed = { fine: false, time: false };
                    criminal.processed[type] = !criminal.processed[type];
                    this.renderMdt();
                }
            },

            // --- MDT ACTIONS & MODALS ---

            changeReportType(id, type) {
                const report = this.findMdtItem('reports', id);
                if (report) {
                    report.type = type;
                    this.renderMdt();
                }
            },

            toggleMdtEntity(reportId, type, id, forcedRole = '') {
                const report = this.findMdtItem('reports', reportId);
                if (!report) return;

                let listName = '';
                if (type === 'officer') listName = 'officersInvolved';
                if (type === 'person') listName = 'personsInvolved';
                if (type === 'vehicle') listName = 'vehiclesInvolved';

                const existingIndex = report[listName].findIndex(x => String(x.id || x.cid || x.plate) === String(id));

                if (existingIndex > -1) {
                    // Check if we are "toggling" the same role or switching roles
                    const existingItem = report[listName][existingIndex];
                    if (forcedRole && existingItem.role !== forcedRole) {
                        // Switch Role
                        existingItem.role = forcedRole;
                    } else {
                        // Remove (Toggle Off)
                        report[listName].splice(existingIndex, 1);
                    }
                } else {
                    // Add
                    if (type === 'officer') {
                        const item = this.state.mdt.mockOfficers.find(i => String(i.id) === String(id));
                        if (item) report[listName].push({ ...item, role: 'Officer' });
                    } else if (type === 'person') {
                        const item = this.state.mdt.mockPersons.find(i => String(i.cid) === String(id));
                        const role = forcedRole || (report.personsInvolved.length === 0 ? 'Criminal' : 'Witness');
                        if (item) report[listName].push({ ...item, role: role });
                    } else if (type === 'vehicle') {
                        const item = (this.state.mdt.data.vehicles || []).find(i => String(i.id) === String(id));
                        if (item) report[listName].push({ ...item });
                    }
                }

                this.updateEntityModalUI(reportId, type, listName);
                this.renderMdt();
            },

            updateEntityModalUI(reportId, type, listName) {
                const report = this.findMdtItem('reports', reportId);
                const list = report[listName] || [];

                // Update Grid Highlights
                document.querySelectorAll('.mdt-entity-item').forEach(el => {
                    const id = el.getAttribute('data-id');
                    const isSelected = list.some(x => String(x.id || x.cid || x.plate) === String(id));

                    if (isSelected) {
                        el.classList.add('border-green-500', 'bg-green-900/20');
                        el.classList.remove('border-gray-700', 'hover:border-blue-500', 'hover:bg-blue-900/30');
                    } else {
                        el.classList.remove('border-green-500', 'bg-green-900/20');
                        el.classList.add('border-gray-700', 'hover:border-blue-500', 'hover:bg-blue-900/30');
                    }
                });

                // Update Selected Tags
                const container = document.getElementById('mdt-selected-container');
                if (container) {
                    container.innerHTML = list.map(item => `
            <div class="bg-green-900/40 border border-green-500/50 text-green-300 text-xs px-2 py-1 rounded flex items-center space-x-2">
                            <span>${item.name || item.plate}</span>
                            <button onclick="app.toggleMdtEntity('${reportId}', '${type}', '${item.id || item.cid || item.plate}')" class="hover:text-white"><i class="fas fa-times"></i></button>
                        </div>
            `).join('');
                }
            },

            showMdtEntityModal(reportId, type, title, rolePlaceholder, forcedRole = null) {
                let items = [];
                let listName = '';
                // Fix: Use live data arrays instead of static mock arrays
                if (type === 'officer') {
                    // Sync: Merge mock officers with currently active Dispatch Units
                    const dispatchUnits = this.state.units.map(u => ({
                        id: u.id,
                        callsign: u.callsign,
                        name: u.name,
                        image: 'https://placehold.co/100x100/1e293b/60a5fa?text=OFF' // Default placeholder
                    }));
                    // Combine and Remove Duplicates (by name or callsign) if needed. 
                    // For now, simple spread is fine as mockOfficers are separate entities in this mock
                    items = [...(this.state.mdt.data.officers || this.state.mdt.mockOfficers), ...dispatchUnits];
                    listName = 'officersInvolved';
                }
                if (type === 'person') { items = this.state.mdt.data.profiles; listName = 'personsInvolved'; }
                if (type === 'vehicle') { items = this.state.mdt.data.vehicles; listName = 'vehiclesInvolved'; }

                const report = this.findMdtItem('reports', reportId);
                const currentList = report[listName] || [];

                // Filter logic
                window.filterMdtEntities = (term) => {
                    term = term.toLowerCase();
                    document.querySelectorAll('.mdt-entity-item').forEach(el => {
                        const name = el.getAttribute('data-search').toLowerCase();
                        if (name.includes(term)) el.style.display = 'block';
                        else el.style.display = 'none';
                    });
                };

                const overlay = document.getElementById('modal-overlay');
                overlay.innerHTML = `
            <div class="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4">
                <div class="bg-gray-900 border border-gray-700 w-full max-w-3xl rounded-lg shadow-2xl flex flex-col max-h-[85vh]">
                    <div class="p-4 border-b border-gray-700 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <h3 class="text-xl font-bold text-white uppercase">${title}</h3>
                            <button onclick="document.getElementById('modal-overlay').style.display = 'none'" class="text-gray-400 hover:text-white">
                                <i class="fas fa-times text-xl"></i>
                            </button>
                        </div>

                        <!-- Search & Selected -->
                        <div class="space-y-3">
                            <div class="relative">
                                <i class="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500"></i>
                                <input type="text" placeholder="Search..."
                                    oninput="window.filterMdtEntities(this.value)"
                                    class="w-full bg-gray-900 border border-gray-600 rounded pl-9 pr-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none">
                            </div>
                            <div id="mdt-selected-container" class="flex flex-wrap gap-2 min-h-[30px]">
                                <!-- Tags injected via JS -->
                            </div>
                        </div>
                    </div>

                    <div class="p-4 overflow-y-auto custom-scrollbar flex-grow bg-gray-900">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            ${items.map(item => {
                    const id = item.id || item.cid || item.plate;
                    // Check if selected AND matches the intended role context
                    const existingItem = currentList.find(x => String(x.id || x.cid || x.plate) === String(id));
                    const isSelected = existingItem && (!forcedRole || existingItem.role === forcedRole);

                    const baseClasses = "mdt-entity-item bg-gray-800 border p-3 rounded cursor-pointer transition-all group";
                    const activeClasses = isSelected ? "border-green-500 bg-green-900/20" :
                        (existingItem ? "border-yellow-600/50 bg-yellow-900/10 opacity-75" : "border-gray-700 hover:border-blue-500 hover:bg-blue-900/30");

                    // Tooltip or indicator if they are already added but as a different role
                    const roleIndicator = existingItem && !isSelected ? ` <span class="text-[10px] text-yellow-500 font-bold ml-2">(${existingItem.role})</span>` : '';

                    // Display Name Logic
                    let displayName = item.name || item.plate || 'Unknown';
                    let searchMeta = displayName;
                    if (type === 'vehicle') {
                        displayName = `${item.make || 'Unknown'} ${item.model || ''} <span class="text-xs text-blue-400 font-mono ml-1">[${item.plate}]</span>`;
                        searchMeta = `${item.make} ${item.model} ${item.plate} ${item.owner}`.toLowerCase();
                    }

                    return `
                        <div onclick="app.toggleMdtEntity('${reportId}', '${type}', '${id}', '${forcedRole || ''}')" 
                            data-id="${id}"
                            data-search="${searchMeta}"
                            class="${baseClasses} ${activeClasses}">
                            <div class="font-bold text-gray-200 group-hover:text-white flex items-center">
                                ${displayName}
                                ${roleIndicator}
                            </div>
                            <div class="text-xs text-gray-500 group-hover:text-blue-300">
                                ${type === 'officer' ? item.callsign : (item.role || rolePlaceholder)}
                            </div>
                            <!-- Hidden meta for search -->
                            <div class="hidden">${searchMeta}</div>
                        </div>
            `;
                }).join('')}
                        </div>
                    </div>
                </div>
                </div>
            `;
                overlay.style.display = 'flex';
                // Initialize tags
                this.updateEntityModalUI(reportId, type, listName);
            },

            removeMdtEntity(reportId, listName, index) {
                const report = this.findMdtItem('reports', reportId);
                if (report && report[listName]) {
                    report[listName].splice(index, 1);
                    this.renderMdt();
                }
            },

            showPenalCodeModal(reportId, criminalCid) {
                const overlay = document.getElementById('modal-overlay');

                // Flattens list for searching
                window.filterPenalCodes = (term) => {
                    term = term.toLowerCase();
                    document.querySelectorAll('.penal-code-item').forEach(el => {
                        const title = el.getAttribute('data-title').toLowerCase();
                        if (title.includes(term)) el.style.display = 'flex';
                        else el.style.display = 'none';
                    });
                };

                overlay.innerHTML = `
            <div class="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4">
                <div class="bg-gray-900 border border-gray-700 w-full max-w-4xl rounded-lg shadow-2xl flex flex-col max-h-[85vh]">
                    <div class="p-4 border-b border-gray-700 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <h3 class="text-xl font-bold text-white uppercase whitespace-nowrap">Add Charges</h3>
                            <button onclick="document.getElementById('modal-overlay').style.display = 'none'" class="text-gray-400 hover:text-white ml-4">
                                <i class="fas fa-times text-xl"></i>
                            </button>
                        </div>

                        <!-- Search & Tags -->
                        <div class="space-y-3">
                            <div class="relative w-full">
                                <i class="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500"></i>
                                <input type="text" placeholder="Search charges..."
                                    oninput="window.filterPenalCodes(this.value)"
                                    class="w-full bg-gray-900 border border-gray-600 rounded pl-9 pr-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none placeholder-gray-600">
                            </div>
                            <div id="pc-selected-container" class="flex flex-wrap gap-2 min-h-[30px] max-h-[100px] overflow-y-auto custom-scrollbar p-1">
                                <!-- Tags injected via JS -->
                            </div>
                        </div>
                    </div>
                    <div class="p-4 overflow-y-auto custom-scrollbar flex-grow bg-gray-900">
                        <div class="grid grid-cols-1 gap-2">
                            ${this.state.penalCodes.map(code => {
                    return `
                                    <div class="penal-code-item flex justify-between items-center bg-gray-800 border border-gray-700 p-3 rounded transition-colors group" data-title="${code.title}" data-id="${code.id}">
                                        <div class="flex-grow">
                                            <div class="flex items-center space-x-2">
                                                <span class="font-bold text-gray-200 group-hover:text-white">${code.title}</span>
                                                <span class="text-xs bg-gray-700 text-gray-400 px-2 rounded">${code.class}</span>
                                            </div>
                                            <div class="text-xs text-gray-500 mt-1">${code.description || ''}</div>
                                        </div>
                                         <div class="flex items-center space-x-6 mr-4">
                                            <div class="text-right">
                                                <div class="text-xs font-mono text-blue-400">${code.jail_time}</div>
                                                <div class="text-xs font-mono text-green-400">$${code.fine}</div>
                                            </div>
                                            <button onclick="app.toggleCharge('${reportId}', '${criminalCid}', '${code.id}')"
                                                class="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1 rounded uppercase shadow hover:shadow-lg transition-all">
                                                ADD
                                            </button>
                                        </div>
                                    </div>
                                `}).join('')}
                        </div>
                    </div>
                </div>
                </div>
            `;
                overlay.style.display = 'flex';
                this.updatePenalCodeModalUI(reportId, criminalCid);
            },

            showImageInputModal(reportId) {
                const overlay = document.getElementById('modal-overlay');
                overlay.innerHTML = `
            <div class="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4">
                <div class="bg-gray-900 border border-gray-700 w-full max-w-lg rounded-lg shadow-2xl flex flex-col">
                    <div class="p-4 border-b border-gray-700 bg-gray-800 flex justify-between items-center">
                        <h3 class="text-xl font-bold text-white uppercase">Add Images</h3>
                        <button onclick="document.getElementById('modal-overlay').style.display = 'none'" class="text-gray-400 hover:text-white">
                            <i class="fas fa-times text-xl"></i>
                        </button>
                    </div>
                    <div class="p-6 space-y-4">
                        <p class="text-gray-400 text-xs mb-2">Paste image URLs below. You can paste multiple URLs separated by new lines.</p>
                        <textarea id="image-input-area" rows="6" class="w-full bg-black/30 border border-gray-600 rounded p-3 text-white text-sm focus:border-blue-500 focus:ring-0 placeholder-gray-600 font-mono" placeholder="https://example.com/image1.png\nhttps://example.com/image2.jpg"></textarea>

                        <div class="flex justify-end space-x-2">
                            <button onclick="document.getElementById('modal-overlay').style.display = 'none'" class="px-4 py-2 bg-transparent text-gray-400 font-bold text-xs uppercase hover:text-white">Cancel</button>
                            <button onclick="app.addReportImages('${reportId}')" class="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase rounded shadow-lg transition-all">Add Images</button>
                        </div>
                    </div>
                </div>
                </div>
            `;
                overlay.style.display = 'flex';
                setTimeout(() => document.getElementById('image-input-area').focus(), 100);
            },

            addReportImages(reportId) {
                const input = document.getElementById('image-input-area').value;
                if (!input.trim()) return;

                const report = this.findMdtItem('reports', reportId);
                if (report) {
                    if (!report.images) report.images = [];
                    // Split by new line, comma, or space if needed (simpler: newline or comma)
                    const urls = input.split(/[\n,]+/).map(u => u.trim()).filter(u => u.length > 0);
                    report.images.push(...urls);
                    this.renderMdt(); // Full render required to show thumbnails
                    this.showInfoModal('Images attached successfully.');
                }
            },

            showDeleteConfirmation(reportId) {
                this.showConfirmModal('Are you sure you want to permanently delete this report? This action cannot be undone.', () => {
                    const idx = this.state.mdt.reports.findIndex(r => r.id === reportId);
                    if (idx > -1) {
                        this.state.mdt.reports.splice(idx, 1);
                        this.addLog(`Report #${reportId} deleted.`);
                        this.renderMdt();
                    }
                });
            },

            removeReportImage(reportId, idx) {
                const report = this.findMdtItem('reports', reportId);
                if (report && report.images) {
                    report.images.splice(idx, 1);
                    this.renderMdt();
                }
            },




            toggleCharge(reportId, criminalCid, chargeId) {
                const report = this.findMdtItem('reports', reportId);
                if (!report) return;

                const existingIndex = (report.charges || []).findIndex(c => String(c.criminalCid) === String(criminalCid) && c.id === chargeId);

                if (existingIndex > -1) {
                    // Remove
                    report.charges.splice(existingIndex, 1);
                } else {
                    // Add
                    const chargeBase = this.state.penalCodes.find(c => c.id === chargeId);
                    if (chargeBase) {
                        if (!report.charges) report.charges = [];
                        report.charges.push({
                            ...chargeBase,
                            criminalCid: String(criminalCid),
                            guilty: true,
                            fined: true,
                            jail_time: parseInt(chargeBase.jail_time) || 0
                        });
                    }
                }

                this.updatePenalCodeModalUI(reportId, criminalCid);
                this.renderMdt(); // Renders background processing list (and prevents scroll reset via previous fix)
            },

            updatePenalCodeModalUI(reportId, criminalCid) {
                const report = this.findMdtItem('reports', reportId);
                const charges = (report.charges || []).filter(c => String(c.criminalCid) === String(criminalCid));

                // Update List Highlights
                document.querySelectorAll('.penal-code-item').forEach(el => {
                    const id = el.getAttribute('data-id');
                    const isSelected = charges.some(c => c.id === id);
                    const btn = el.querySelector('button');

                    if (isSelected) {
                        el.classList.add('border-green-500', 'bg-green-900/20');
                        el.classList.remove('border-gray-700', 'hover:bg-slate-800');
                        if (btn) {
                            btn.textContent = 'REMOVE';
                            btn.className = 'bg-red-600 hover:bg-red-500 text-white text-xs font-bold px-3 py-1 rounded uppercase shadow hover:shadow-lg transition-all';
                        }
                    } else {
                        el.classList.remove('border-green-500', 'bg-green-900/20');
                        el.classList.add('border-gray-700', 'hover:bg-slate-800');
                        if (btn) {
                            btn.textContent = 'ADD';
                            btn.className = 'bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1 rounded uppercase shadow hover:shadow-lg transition-all';
                        }
                    }
                });

                // Update Tags
                const container = document.getElementById('pc-selected-container');
                if (container) {
                    container.innerHTML = charges.map(c => `
            < div class="bg-green-900/40 border border-green-500/50 text-green-300 text-xs px-2 py-1 rounded flex items-center space-x-2" >
                            <span>${c.title}</span>
                            <button onclick="app.toggleCharge('${reportId}', '${criminalCid}', '${c.id}')" class="hover:text-white"><i class="fas fa-times"></i></button>
                        </div >
            `).join('');
                }
            },

            updateCriminalTotals(reportId, criminalCid) {
                const report = this.findMdtItem('reports', reportId);
                if (!report) return;
                const criminal = report.personsInvolved.find(p => String(p.cid) === String(criminalCid));
                if (!criminal) return;

                const charges = (report.charges || []).filter(c => String(c.criminalCid) === String(criminalCid));
                const totalMonths = charges.reduce((acc, c) => acc + (c.guilty ? (parseInt(c.jail_time) || 0) : 0), 0);
                const totalFine = charges.reduce((acc, c) => acc + (c.fined ? (parseInt(c.fine) || 0) : 0), 0);

                const reductions = criminal.reductions || { months: 0, fine: 0 };
                const finalMonths = Math.round(totalMonths * (1 - (reductions.months || 0) / 100));
                const finalFine = Math.round(totalFine * (1 - (reductions.fine || 0) / 100));

                const tmEl = document.getElementById(`total - months - ${criminalCid} `);
                if (tmEl) tmEl.textContent = `${totalMonths} m`;
                const tfEl = document.getElementById(`total - fine - ${criminalCid} `);
                if (tfEl) tfEl.textContent = `$${totalFine} `;
                const fmEl = document.getElementById(`final - months - ${criminalCid} `);
                if (fmEl) fmEl.textContent = `${finalMonths} m`;
                const ffEl = document.getElementById(`final - fine - ${criminalCid} `);
                if (ffEl) ffEl.textContent = `$${finalFine} `;
            },

            toggleChargeStatus(reportId, criminalCid, chargeIndex, field) {
                const report = this.findMdtItem('reports', reportId);
                if (report && report.charges) {
                    const filteredCharges = report.charges.filter(c => String(c.criminalCid) === String(criminalCid));
                    const targetCharge = filteredCharges[chargeIndex];

                    if (targetCharge) {
                        if (field === 'guilty') targetCharge.guilty = !targetCharge.guilty;
                        if (field === 'fined') targetCharge.fined = !targetCharge.fined;

                        // Targeted Update
                        const row = document.getElementById(`charge - row - ${criminalCid} -${chargeIndex} `);
                        if (row) {
                            if (targetCharge.guilty) {
                                row.classList.remove('border-transparent');
                                row.classList.add('border-blue-500');
                            } else {
                                row.classList.remove('border-blue-500');
                                row.classList.add('border-transparent');
                            }
                        }
                        this.updateCriminalTotals(reportId, criminalCid);
                    }
                }
            },

            updateReduction(reportId, criminalCid, field, value) {
                const report = this.findMdtItem('reports', reportId);
                const criminal = report.personsInvolved.find(p => String(p.cid) === String(criminalCid));
                if (criminal) {
                    if (!criminal.reductions) criminal.reductions = {};
                    const val = parseInt(value) || 0;
                    criminal.reductions[field] = val;

                    // Update Percentage Label
                    const labelId = field === 'months' ? `red - months - val - ${criminalCid} ` : `red - fine - val - ${criminalCid} `;
                    const label = document.getElementById(labelId);
                    if (label) {
                        label.textContent = val + '%';
                    }

                    this.updateCriminalTotals(reportId, criminalCid);
                }
            },



            showInfoModal(msg) {
                const modal = document.getElementById('confirm-modal');
                document.getElementById('confirm-title').textContent = "Notification";
                document.getElementById('confirm-msg').textContent = msg;
                document.getElementById('confirm-btn-yes').style.display = 'none';
                document.getElementById('confirm-modal-cancel').textContent = 'OK';
                modal.style.display = 'flex';
                document.getElementById('confirm-modal-cancel').onclick = () => modal.style.display = 'none';
            },

            // --- DASHBOARD RENDERING & LOGIC ---
            showDashboardSection(section) {
                this.state.dashboardSection = section;
                document.querySelectorAll('.dash-section').forEach(el => el.classList.remove('active'));

                // Sidebar Active State
                document.querySelectorAll('.dashboard-nav-btn').forEach(btn => {
                    if (btn.dataset.section === section) {
                        btn.classList.add('active');
                    } else {
                        btn.classList.remove('active');
                    }
                });

                document.getElementById(`dash-${section}`).classList.add('active');
                if (section === 'briefings') this.renderDashboard('briefings'); // Explicit render for first load if needed
                this.renderDashboard(section);
            },

            renderDashboard(section) {
                if (section === 'briefings') {
                    const saspList = document.getElementById('briefings-sasp');
                    const deptList = document.getElementById('briefings-dept');

                    saspList.innerHTML = this.state.briefings.filter(b => b.type === 'SASP').map(b => this.createBriefingHTML(b)).join('');
                    if (saspList.innerHTML === '') saspList.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 20px; font-style: italic;">No SASP bulletins found.</div>';

                    deptList.innerHTML = this.state.briefings.filter(b => b.type === 'DEPT').map(b => this.createBriefingHTML(b)).join('');
                    if (deptList.innerHTML === '') deptList.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 20px; font-style: italic;">No Department bulletins found.</div>';

                } else if (section === 'alerts') {
                    const wList = document.getElementById('warrants-list');
                    wList.innerHTML = this.state.warrants.map(w => this.createAlertCardHTML(w, 'warrants')).join('');
                    if (wList.innerHTML === '') wList.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 20px; font-style: italic;">No active warrants.</div>';

                    const bList = document.getElementById('bolos-list');
                    bList.innerHTML = this.state.bolos.map(b => this.createAlertCardHTML(b, 'bolos')).join('');
                    if (bList.innerHTML === '') bList.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 20px; font-style: italic;">No active BOLOs.</div>';

                } else if (section === 'doc') {
                    const inmateList = document.getElementById('inmates-list');
                    inmateList.innerHTML = this.state.inmates.map(i => this.createAlertCardHTML(i, 'inmates')).join('');
                    if (inmateList.innerHTML === '') inmateList.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 10px; font-style: italic;">No inmates currently in custody.</div>';

                    // Mock DOC Roster
                    const docRoster = document.getElementById('doc-roster-list');
                    // Mock doc officers are just 10-8 units with specific labels/callsigns
                    const docUnits = this.state.units.filter(u => u.status === '10-8' && (u.label.includes('DOC') || u.callsign.startsWith('D-')));

                    docRoster.innerHTML = docUnits.length > 0 ?
                        docUnits.map(u => `<div class="unit-row st-8" style="border-left-color: var(--status-available); cursor: default;">
            <div class="unit-left"><span class="unit-callsign-box">${u.callsign}</span><span class="unit-name">${u.name}</span></div>
                        </div>`).join('') :
                        '<div style="color: var(--text-muted); text-align: center; padding: 20px; font-style: italic;">No DOC units currently identified.</div>';

                } else if (section === 'sop') {
                    // SOP content remains placeholder for now
                    document.getElementById('dash-sop').querySelector('.dash-content').innerHTML =
                        '<div style="color: var(--text-muted); text-align: center; padding: 40px; font-style: italic;">Standard Operating Procedures documentation is under construction.</div>';
                } else if (section === 'penal') {
                    this.renderPenalCodes('');
                } else if (section === 'roster') {
                    this.renderRoster();
                }
            },

            createBriefingHTML(b) {
                return `
            <div class="briefing-item anim-fade">
                        <button class="btn-del-sm" onclick="app.deleteItem('briefings', ${b.id})">✖</button>
                        <div class="briefing-title">${b.title}</div>
                        <div class="briefing-body">${b.desc}</div>
                        ${b.img ? `<img src="${b.img}" class="briefing-img" onerror="this.onerror=null; this.src='https://placehold.co/300x200/333/fff?text=Image+Not+Found'" onclick="app.openLightbox('${b.img}')">` : ''}
        <div class="alert-meta" style="margin-top: 5px;">Posted by ${b.author} on ${b.date}</div>
                    </div>
            `;
            },

            createAlertCardHTML(item, type) {
                const isWarrant = type === 'warrants';
                const isBolo = type === 'bolos';
                const isInmate = type === 'inmates';

                const borderColor = isWarrant ? 'var(--prio-crit)' : isBolo ? 'var(--prio-high)' : 'var(--prio-low)';

                let title = '';
                let metaHtml = '';
                let statusClass = '';
                let statusText = '';

                // --- DATA EXTRACTION ---
                if (isWarrant) {
                    title = item.name;
                    metaHtml = `<div class="alert-meta"> CID: <span style="font-weight:600;">${item.cid}</span></div>
                                 <div class="alert-meta">Crime: ${item.crime}</div>
                                 <div class="alert-meta">Report: #${item.report} | Time: ${item.time}</div>`;
                    statusClass = 'red';
                    statusText = item.status;
                } else if (isBolo) {
                    // Title set to vehicle name for large display
                    title = `${item.vehicle} `;
                    metaHtml = `<div class="alert-meta"> Plate: <span style="font-weight:600; color:white;">${item.plate}</span></div>
                                 <div class="alert-meta">Color: ${item.color}</div>
                                 <div class="alert-meta">Report: #${item.report}</div>`;
                    statusClass = 'yellow';
                    statusText = item.status;
                } else if (isInmate) {
                    title = item.name;
                    metaHtml = `<div class="alert-meta"> CID: ${item.cid}</div>
                                 <div class="alert-meta">Report: #${item.report}</div>
                                 <div class="alert-meta">Sentence: <span style="font-weight:600; color:var(--status-available)">${item.time}</span></div>`;
                    statusClass = 'green';
                    statusText = 'IN CUSTODY';
                }

                // --- RENDERING ---

                // Vertical Card Layout for Warrants and BOLOs
                if (isWarrant || isBolo) {
                    const photoSrc = item.img || (isWarrant ? 'https://placehold.co/320x120/555/eee?text=WANTED+PERSON' : 'https://placehold.co/320x120/555/eee?text=BOLO+VEHICLE');

                    return `
            <div class="alert-card-vertical anim-fade" style="border-left-color: ${borderColor};">
                <img class="alert-photo" src="${photoSrc}" onerror="this.onerror=null; this.src='${photoSrc}'" alt="${title}">
                    <div class="alert-details">
                        <div class="alert-title">${title}</div>
                        <div style="font-size: 0.8rem; color: ${borderColor}; font-weight: 700; margin-bottom: 10px; text-transform: uppercase;">${isWarrant ? 'Warrant Active' : 'Be On Look Out (BOLO)'}</div>
                        ${metaHtml}
                        <div class="modal-actions" style="margin-top:10px; justify-content: flex-start;">
                            <button class="btn rf-btn-edit" onclick="app.openAlertStatusModal(${item.id}, '${type}')">Manage Status</button>
                        </div>
                    </div>
                    <span class="alert-status ${statusClass}">
                        ${statusText}
                    </span>
                    <button class="btn-del-sm" onclick="app.deleteItem('${type}', ${item.id})">✖</button>
                </div>
        `;
                }

                // Horizontal Card Layout for Inmates (Original format preserved)
                const cardClass = isInmate ? 'inmate-row' : 'alert-card';
                return `
            <div class="${cardClass}" style="border-left-color: ${borderColor};">
                <img class="alert-photo" src="${item.img}" onerror="this.onerror=null; this.src='https://placehold.co/40x40/334155/f8fafc?text=IMG';" alt="${title}">
                    <div class="alert-details">
                        <div class="alert-title">${title}</div>
                        ${metaHtml}
                    </div>
                    <span class="alert-status ${statusClass}">
                        ${statusText}
                    </span>
                    <button class="btn-del-sm" style="position:absolute; top: 2px; right: 2px;" onclick="app.deleteItem('${type}', ${item.id})">✖</button>
                </div>
        `;
            },

            renderPenalCodes(query) {
                const list = document.getElementById('dash-penal-list');
                const codes = this.state.penalCodes || [];
                const q = query.toLowerCase();

                const filtered = codes.filter(c => c.title.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || (c.code && c.code.toLowerCase().includes(q)));

                if (filtered.length === 0) {
                    list.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 20px;">No penal codes found matching "${query}".</div>`;
                    return;
                }

                // Group by Category
                const categories = [...new Set(filtered.map(c => c.category))].sort();
                let html = '';

                categories.forEach(cat => {
                    const items = filtered.filter(c => c.category === cat);
                    if (items.length > 0) {
                        html += `<div style="grid-column: 1 / -1; margin-top: 20px; margin-bottom: 10px; border-bottom: 2px solid #334155; padding-bottom: 5px;">
            <h4 style="margin: 0; color: #94a3b8; font-size: 1rem; font-weight: 800; text-transform: uppercase;">${cat}</h4>
                                 </div>`;

                        items.forEach(c => {
                            let color = '#94a3b8'; // Default
                            let severity = c.class || 'Unknown';

                            // Color Coding Logic
                            if (severity.includes('Infraction')) color = 'var(--status-available)'; // Green
                            else if (severity.includes('Misdemeanor')) color = 'var(--status-busy)'; // Yellow
                            else if (severity.includes('Felony') || severity.includes('Capital')) color = '#ef4444'; // Red (using direct hex for better visibility or var(--prio-crit))

                            const jailTime = c.jail_time ? c.jail_time.replace(/ months?/i, 'M').replace(/ years?/i, 'Y') : '??';

                            html += `
            <div class="briefing-item" style="border-left: 4px solid ${color}; background: rgba(30, 41, 59, 0.4);">
                                    <div class="briefing-title" style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:4px;">
                                        <div style="display:flex; flex-direction:column;">
                                            <span style="font-size:1rem;">${c.title}</span>
                                            <span style="font-size:0.75rem; color:${color}; font-weight:700; opacity:0.9;">${c.code} • ${severity.toUpperCase()}</span>
                                        </div>
                                        <span style="color: #cbd5e1; font-family:monospace; font-size: 0.9rem; white-space:nowrap; background:rgba(0,0,0,0.3); padding:2px 6px; border-radius:4px;">${jailTime} / $${c.fine}</span>
                                    </div>
                                    <div class="briefing-body" style="font-size:0.85rem; color:#94a3b8; margin-top:4px;">${c.description || c.desc}</div>
                                </div>
            `;
                        });
                    }
                });

                list.innerHTML = html;
            },

            openAlertStatusModal(id, type) {
                const modal = document.getElementById('alert-status-modal');
                const contentDiv = document.getElementById('alert-status-content');
                const collection = this.state[type];
                const item = collection.find(i => i.id === id);
                if (!item) return this.showInfoModal('Item not found.');

                const isWarrant = type === 'warrants';
                const title = isWarrant ? `Manage Warrant: ${item.name} ` : `Manage BOLO: ${item.vehicle || item.plate} `;

                // Define actions based on type
                const statusOptions = isWarrant
                    ? [
                        { value: 'Active', label: 'Active', color: 'var(--status-offline)' },
                        { value: 'Served', label: 'Served / Cleared', color: 'var(--status-available)' },
                        { value: 'Inactive', label: 'Inactive / Void', color: 'var(--status-busy)' }
                    ]
                    : [
                        { value: 'Active', label: 'Active BOLO', color: 'var(--status-busy)' },
                        { value: 'Cleared', label: 'Cleared', color: 'var(--status-available)' },
                        { value: 'Deleted', label: 'Deleted / Expired', color: 'var(--status-offline)' }
                    ];

                let optionsHtml = statusOptions.map(opt => `
            <button class="btn" style="background:${opt.color}; width:100%; margin-bottom:10px;"
        onclick="app.updateAlertStatus(${id}, '${type}', '${opt.value}')">
            Set Status: ${opt.label}
                    </button>
            `).join('');

                const deleteButton = `<button class="btn" style="background:var(--status-panic); width:100%; margin-top:15px;"
        onclick="app.deleteItem('${type}', ${id})">
            Permanently Delete Alert
                </button>`;

                document.getElementById('alert-status-title').textContent = title;
                contentDiv.innerHTML = `
            <div style="font-size:0.9rem; color:#ccc; margin-bottom:15px;">
                Current Status: <span style="font-weight:bold;">${item.status}</span>
                    </div>
            ${optionsHtml}
        <div class="ctx-divider"></div>
                    ${deleteButton}
        `;
                modal.style.display = 'flex';
            },

            updateAlertStatus(id, type, newStatus) {
                const collection = this.state[type];
                const index = collection.findIndex(i => i.id === id);

                if (index !== -1) {
                    collection[index].status = newStatus;

                    // Logic to remove from live list if status is terminal (Served, Cleared, Inactive, Deleted)
                    const terminalStatuses = ['Served', 'Cleared', 'Inactive', 'Deleted'];
                    if (terminalStatuses.includes(newStatus)) {
                        this.state[type] = collection.filter(i => i.id !== id);
                        this.addLog(`${type.slice(0, -1).toUpperCase()} #${id} status changed to ${newStatus} and removed from Active Alerts.`);
                    } else {
                        this.addLog(`${type.slice(0, -1).toUpperCase()} #${id} status changed to ${newStatus}.`);
                    }
                }
                document.getElementById('alert-status-modal').style.display = 'none';
                this.renderDashboard(this.state.dashboardSection);
            },

            switchAlertTab(tab) {
                // Not used in the current dual-column layout but kept for potential future use
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.getElementById(`tab - ${tab} `).classList.add('active');
                // The actual rendering is handled by renderDashboard('alerts')
                this.renderDashboard('alerts');
            },

            openLightbox(src) {
                if (!src) return;
                const lb = document.getElementById('lightbox');
                const imgEl = document.getElementById('lightbox-img');
                if (!imgEl) {
                    const img = document.createElement('img');
                    img.id = 'lightbox-img';
                    img.src = src;
                    lb.appendChild(img);
                } else {
                    imgEl.src = src;
                }
                lb.style.display = 'flex';
            },

            showConfirmModal(msg, onYes) {
                const modal = document.getElementById('confirm-modal');
                document.getElementById('confirm-title').textContent = "Confirm Action";
                document.getElementById('confirm-msg').textContent = msg;
                document.getElementById('confirm-btn-yes').style.display = 'inline-block';
                document.getElementById('confirm-modal-cancel').textContent = 'No';
                modal.style.display = 'flex';
                document.getElementById('confirm-btn-yes').onclick = () => {
                    onYes();
                    modal.style.display = 'none';
                };
            },

            deleteItem(collectionName, id) {
                this.showConfirmModal(`Delete item #${id} from ${collectionName}? This action is permanent.`, () => {
                    this.state[collectionName] = this.state[collectionName].filter(i => i.id !== id);
                    this.renderDashboard(this.state.dashboardSection);
                    this.addLog(`Item deleted from ${collectionName}: #${id} `);
                });
            },

            // --- Form Submitters (Local State) ---
            submitBriefing() {
                const title = document.getElementById('nb-title').value;
                const desc = document.getElementById('nb-desc').value;
                const img = document.getElementById('nb-img').value;
                const type = document.getElementById('nb-type').value;
                if (!title || !desc) return this.showInfoModal('Title and Description required.');

                this.state.briefings.unshift({
                    id: Date.now(), title, desc, img, type,
                    author: this.state.currentUserUnit?.name || 'Dispatcher',
                    date: new Date().toLocaleDateString()
                });
                this.closeModalAndRender('briefings');
                this.addLog(`New Briefing posted: ${title} `);
            },
            submitWarrant() {
                const name = document.getElementById('nw-name').value;
                const cid = document.getElementById('nw-cid').value;
                const crime = document.getElementById('nw-crime').value;
                const report = document.getElementById('nw-report').value;
                const time = document.getElementById('nw-time').value;
                const img = document.getElementById('nw-img').value;
                if (!name || !crime) return this.showInfoModal('Name and Crime required.');

                this.state.warrants.unshift({
                    id: Date.now(), name, cid, crime, report, img,
                    time: time + ' Months',
                    status: 'Active'
                });
                this.closeModalAndRender('alerts');
                this.addLog(`New Warrant issued for ${name}.`);
            },
            submitBolo() {
                const veh = document.getElementById('nbo-veh').value;
                const plate = `T${Math.floor(Math.random() * 900) + 100}${Math.floor(Math.random() * 9)} `
                const color = document.getElementById('nbo-color').value;
                const report = document.getElementById('nbo-report').value;
                const img = document.getElementById('nbo-img').value;
                if (!veh) return this.showInfoModal('Vehicle Name required.');

                this.state.bolos.unshift({
                    id: Date.now(), vehicle: veh, plate: plate, color, report, img,
                    status: 'Active'
                });
                this.closeModalAndRender('alerts');
                this.addLog(`New BOLO issued for ${veh}.`);
            },
            submitInmate() {
                const name = document.getElementById('ni-name').value;
                const cid = document.getElementById('ni-cid').value;
                const time = document.getElementById('ni-time').value;
                const report = document.getElementById('ni-report').value;
                const img = document.getElementById('ni-img').value;
                if (!name || !time) return this.showInfoModal('Name and Time required.');

                this.state.inmates.unshift({
                    id: Date.now(), name, cid, report, img,
                    time: time + ' Months',
                });
                this.closeModalAndRender('doc');
                this.addLog(`Inmate ${name} processed for ${time} months.`);
            },
            closeModalAndRender(section) {
                document.getElementById('modal-overlay').style.display = 'none';
                this.renderDashboard(section);
            },

            // --- Dispatch Logic (Local State) ---

            detachFromAllCalls(unitId) {
                // Find and remove unitId from all attached arrays
                this.state.calls.forEach(c => {
                    const index = (c.attached || []).indexOf(unitId);
                    if (index > -1) {
                        c.attached.splice(index, 1);
                    }
                    // Also detach ridealongs
                    const children = this.state.units.filter(u => u.parent === unitId);
                    children.forEach(child => {
                        const childIndex = (c.attached || []).indexOf(child.id);
                        if (childIndex > -1) {
                            c.attached.splice(childIndex, 1);
                        }
                    });
                });
            },

            showInputModal(title, currentValue, onSave, desc) {
                const modal = document.getElementById('input-modal');
                document.getElementById('input-modal-title').textContent = title;
                document.getElementById('input-modal-desc').textContent = desc || '';
                const input = document.getElementById('input-modal-value');
                input.value = currentValue || '';
                modal.style.display = 'flex';
                input.focus();

                document.getElementById('input-modal-submit').onclick = () => {
                    onSave(input.value);
                    modal.style.display = 'none';
                };
            },

            showAssignModal(targetUnitId) {
                const modal = document.getElementById('assign-modal');
                const list = document.getElementById('assign-list');
                list.innerHTML = '';

                // Units that are 10-8 (Available) and solo
                const parents = this.state.units.filter(u => u.id !== targetUnitId && u.parent === null && u.status === '10-8');

                if (parents.length === 0) list.innerHTML = '<div style="padding:10px; color:#999;">No available units to ride with.</div>';
                else {
                    parents.forEach(p => {
                        const row = document.createElement('div');
                        row.className = 'unit-row st-8';
                        row.style.cursor = 'pointer';
                        row.innerHTML = `< span style = "font-weight:bold;" > ${p.callsign}</span > ${p.name} `;
                        row.onclick = () => {
                            const unit = this.state.units.find(u => u.id === targetUnitId);
                            if (unit) {
                                unit.parent = p.id;
                                this.addLog(`${unit.callsign} assigned to ride with ${p.callsign} `);
                                modal.style.display = 'none';
                                this.render();
                            }
                        };
                        list.appendChild(row);
                    });
                }
                modal.style.display = 'flex';
            },

            dragStart(e, id) {
                this.state.dragId = id;
                e.dataTransfer.effectAllowed = 'move';
                setTimeout(() => e.target.style.opacity = '0.5', 0);
            },
            dragEnd(e) { e.target.style.opacity = '1'; this.state.dragId = null; },

            dropOnUnit(e, targetId) {
                e.preventDefault(); e.stopPropagation();

                const dragId = this.state.dragId;
                if (!dragId || dragId === targetId) return;

                const draggedUnit = this.state.units.find(u => u.id === dragId);
                const targetUnit = this.state.units.find(u => u.id === targetId);

                if (draggedUnit && targetUnit) {
                    draggedUnit.parent = targetId;
                    this.addLog(`${draggedUnit.callsign} assigned to ride with ${targetUnit.callsign} `);
                    this.render();
                }
            },

            dropOnCall(e, callId) {
                e.preventDefault();

                const dragId = this.state.dragId;
                if (!dragId) return;

                const draggedUnit = this.state.units.find(u => u.id === dragId);
                const call = this.state.calls.find(c => c.id == callId);
                if (!draggedUnit || !call) return;


                // 1. Detach from all existing calls and set unit parent to null
                this.detachFromAllCalls(draggedUnit.id);
                draggedUnit.parent = null;

                // 2. Prepare units to attach (dragged unit + its children)
                const unitsToAttach = [draggedUnit.id];
                const rideAlongs = this.state.units.filter(u => u.parent === draggedUnit.id);
                rideAlongs.forEach(ra => unitsToAttach.push(ra.id));

                // 3. Attach units to the new call and update unit radio 
                unitsToAttach.forEach(uid => {
                    if (!(call.attached || []).includes(uid)) {
                        call.attached.push(uid);
                    }
                    const u = this.state.units.find(unit => unit.id === uid);
                    if (u) {
                        u.status = '10-6'; // Set to busy/on scene
                        if (call.radio) {
                            u.radio = call.radio;
                        }
                    }
                });

                this.addLog(`${draggedUnit.callsign} attached to incident ${call.code}.`);
                this.render();
            },

            toggleAttach(callId) {
                const u1 = currentUserId;
                const targetCall = this.state.calls.find(c => c.id == callId);
                const myUnit = this.state.currentUserUnit;
                if (!targetCall || !myUnit) return;

                // Determine the primary call to attach to (in case it's an alert marker)
                let primaryCall = targetCall;

                if (targetCall.isAlertMarker && targetCall.originCallId) {
                    primaryCall = this.state.calls.find(c => c.id == targetCall.originCallId);
                }

                if (!primaryCall) {
                    this.addLog("Primary call not found for attachment.");
                    return;
                }

                const myChildren = this.state.units.filter(u => u.parent === u1).map(u => u.id);
                const unitsToToggle = [u1, ...myChildren];
                const amIAttached = (primaryCall.attached || []).includes(u1);

                if (amIAttached) {
                    // DETACH
                    unitsToToggle.forEach(uid => {
                        const index = primaryCall.attached.indexOf(uid);
                        if (index > -1) primaryCall.attached.splice(index, 1);

                        const unitToUpdate = this.state.units.find(u => u.id === uid);
                        if (unitToUpdate) {
                            // unitToUpdate.status = '10-8';
                            unitToUpdate.radio = '1';
                        }
                    });
                    this.addLog(`Unit ${myUnit.callsign} detached from call #${primaryCall.id}.`);
                } else {
                    // ATTACH

                    // Enforce unit limit for high priority
                    const isHighPriority = primaryCall.alert === 'RED' || primaryCall.alert === 'YELLOW';
                    if (isHighPriority) {
                        const maxUnits = 10;
                        const currentAttachedCount = (primaryCall.attached || []).length;
                        const unitsJoiningCount = unitsToToggle.length;
                        if (currentAttachedCount + unitsJoiningCount > maxUnits) {
                            this.showInfoModal(`Attachment denied: Call capped at ${maxUnits} units.Current: ${currentAttachedCount}.`);
                            return;
                        }
                    }

                    // Detach from everything else first
                    this.detachFromAllCalls(u1);
                    myUnit.parent = null;

                    // Attach to this call
                    unitsToToggle.forEach(uid => {
                        if (!primaryCall.attached.includes(uid)) {
                            primaryCall.attached.push(uid);
                        }
                        const unitToUpdate = this.state.units.find(u => u.id === uid);
                        if (unitToUpdate) {
                            // Disabled auto-status change per user request
                            // unitToUpdate.status = '10-6';
                            unitToUpdate.radio = primaryCall.radio || '1';
                        }
                    });

                    this.addLog(`Unit ${myUnit.callsign} attached to call #${primaryCall.id}.`);

                    // Automatically clear the alert marker call once responded to (if applicable)
                    // REMOVED per user request - Alert markers stay until manually cleared (End 77/78)
                    /*if (targetCall.isAlertMarker) {
                        this.state.calls = this.state.calls.filter(c => c.id != targetCall.id);
                    }*/
                }
                this.render();
            },


            ctxAction(act, id, arg) {
                const unit = this.state.units.find(x => x.id === id);
                const call = this.state.calls.find(c => c.id == id); // Note: Call is local mock ID

                if (act.startsWith('unit-')) {
                    if (!unit) return;

                    switch (act) {
                        case 'unit-duty':
                            const newStatus = unit.status === '10-8' ? '10-7' : '10-8';
                            this.setStatusForOtherUnit(unit, newStatus);
                            this.render();
                            break;
                        case 'unit-radio':
                            this.showInputModal("Set Radio Channel", unit.radio, (val) => {
                                unit.radio = val;
                                this.addLog(`Unit ${unit.callsign} radio updated to ${val} `);
                                this.render();
                            }, "Channel Number (0-11)");
                            break;
                        case 'unit-callsign':
                            this.showInputModal("Set Callsign", unit.callsign, (val) => {
                                unit.callsign = val;
                                this.addLog(`Unit ${unit.callsign} renamed to ${val} `);
                                this.render();
                            });
                            break;
                        case 'unit-label':
                            this.showInputModal("Set Unit Label(s)", unit.label, (val) => {
                                unit.label = val;
                                this.addLog(`Unit ${unit.callsign} labels updated`);
                                this.render();
                            }, "Separate multiple labels with commas (e.g. K9, FTO)");
                            break;
                        case 'unit-unassign':
                            unit.parent = null;
                            this.addLog(`${unit.callsign} unassigned(solo)`);
                            this.render();
                            break;
                        case 'unit-assign':
                            this.showAssignModal(id);
                            break;
                        case 'unit-waypoint':
                            this.addLog(`Waypoint set to unit ${unit.callsign} `);
                            break;
                    }
                } else if (act.startsWith('call-')) {
                    if (!call) return;

                    switch (act) {
                        case 'call-code4':
                            this.showConfirmModal("Clear Call (Code 4)?", () => {
                                this.state.calls = this.state.calls.filter(c => c.id != id && c.originCallId != id);
                                this.addLog(`Call cleared(Code 4): ${call.code} `);
                                this.render();
                            });
                            break;
                        case 'call-78': case 'call-77':
                            this.toggleCallAlert(call, act === 'call-78');
                            break;
                        case 'call-rename':
                            this.showInputModal("Rename Incident", call.title, (val) => {
                                call.title = val;
                                this.render();
                            });
                            break;
                        case 'call-radio':
                            this.showInputModal("Set Incident Radio", call.radio, (val) => {
                                call.radio = val;
                                // Update attached units' radios
                                (call.attached || []).forEach(uid => {
                                    const attachedUnit = this.state.units.find(u => u.id === uid);
                                    if (attachedUnit) attachedUnit.radio = val;
                                });
                                this.addLog(`Incident radio set to ${val} - All units synced.`);
                                this.render();
                            }, "Channel Number (0-11)");
                            break;
                        case 'call-waypoint':
                            this.addLog(`Waypoint set to incident ${call.code} `);
                            break;
                    }
                } else if (act === 'inc-attach') {
                    this.toggleAttach(id);
                } else if (act === 'ticker-rename') { // New Ticker actions
                    const callId = this.state.activePrimaryCalls[arg];
                    const targetCall = this.state.calls.find(c => c.id === callId);
                    if (!targetCall) return this.showInfoModal("No active call selected.");

                    this.showInputModal("Rename Incident", targetCall.title, (val) => {
                        targetCall.title = val;
                        this.render();
                    });
                } else if (act === 'ticker-radio') {
                    const callId = this.state.activePrimaryCalls[arg];
                    const targetCall = this.state.calls.find(c => c.id === callId);
                    if (!targetCall) return this.showInfoModal("No active call selected.");

                    this.showInputModal("Set Incident Radio", targetCall.radio, (val) => {
                        targetCall.radio = val;
                        // Update attached units' radios
                        (targetCall.attached || []).forEach(uid => {
                            const attachedUnit = this.state.units.find(u => u.id === uid);
                            if (attachedUnit) attachedUnit.radio = val;
                        });
                        this.addLog(`Incident radio set to ${val} - All units synced.`);
                        this.render();
                    }, "Channel Number (0-11)");

                } else if (act === 'ticker-delete') {
                    const callId = this.state.activePrimaryCalls[arg];
                    const targetCall = this.state.calls.find(c => c.id === callId);
                    if (!targetCall) return this.showInfoModal("No active call selected.");

                    this.showConfirmModal(`Clear Call(Code 4): ${targetCall.title}?`, () => {
                        this.state.calls = this.state.calls.filter(c => c.id != callId && c.originCallId != callId);
                        this.addLog(`Call cleared(Code 4): ${targetCall.code} `);
                        this.render();
                    });
                }

                // FIX 1: Clear Z-index on closing menu
                document.querySelectorAll('.call-card.z-active').forEach(el => el.classList.remove('z-active'));

                document.getElementById('ctx-menu').style.display = 'none';
            },

            setStatusForOtherUnit(unit, newStatus) {
                if (unit.id === currentUserId) {
                    // Use the dedicated current user function if it's the local unit
                    return this.setStatus(newStatus);
                }

                const oldStatus = unit.status;
                unit.status = newStatus;

                if (newStatus === '10-6' && oldStatus !== '10-6') {
                    // Create a generic busy call marker for the unit
                    const busyCall = {
                        id: Date.now(),
                        code: 'BUSY',
                        title: `ADMINISTRATIVE(10 - 6) - ${unit.callsign} `,
                        loc: 'HQ',
                        attached: [unit.id],
                        alert: 'NONE',
                        radio: unit.radio,
                        priority: 'Low',
                        isBusyMarker: true,
                        isPrimary: true,
                        timestamp: Date.now(),
                        docId: Date.now()
                    };
                    this.state.calls.unshift(busyCall);
                } else if (newStatus !== '10-6' && oldStatus === '10-6') {
                    // Remove busy marker call
                    this.state.calls = this.state.calls.filter(c => !(c.isBusyMarker && c.attached.includes(unit.id)));
                }

                this.addLog(`Unit ${unit.callsign} status updated to ${newStatus} `);
            },

            toggleCallAlert(call, isPanic) {
                const code = isPanic ? 'RED' : 'YELLOW';
                const newAlert = call.alert === code ? 'NONE' : code;

                call.alert = newAlert;

                // Remove existing marker calls related to this incident
                this.state.calls = this.state.calls.filter(c => !(c.isAlertMarker && c.originCallId == call.id));

                if (newAlert !== 'NONE') {
                    const reqId = Date.now();
                    const req = {
                        id: reqId,
                        code: isPanic ? '10-78' : '10-77',
                        title: `${isPanic ? 'PANIC BUTTON' : 'BACKUP REQUEST'}: ${call.code} (${call.title})`,
                        loc: call.loc,
                        attached: [],
                        alert: code,
                        radio: call.radio,
                        priority: isPanic ? 'Critical' : 'High',
                        vehicle: isPanic ? 'Officer Needs Help' : 'Backup Requested',
                        direction: 'N/A',
                        isAlertMarker: true,
                        originCallId: call.id, // Link to the primary incident (using its internal ID)
                        isPrimary: false,
                        timestamp: reqId,
                        docId: reqId
                    };
                    this.state.calls.unshift(req);
                    this.addLog(`!!! ${isPanic ? '10-78 PANIC' : '10-77 BACKUP'} TRIGGERED ON ${call.code} !!!`);
                }

                this.render();
            },

            showCtx(e, type, id) {
                e.preventDefault();
                e.stopPropagation();
                const menu = document.getElementById('ctx-menu');

                let x = e.pageX;
                let y = e.pageY;

                if (x + 200 > window.innerWidth) x = window.innerWidth - 200;
                if (y + 300 > window.innerHeight) y = window.innerHeight - 300;


                menu.style.top = `${y}px`;
                menu.style.left = `${x}px`;
                menu.style.display = 'block';
                let html = '';

                if (type === 'unit') {
                    const u = this.state.units.find(x => x.id === id);
                    if (!u) return;
                    html = `<div class="ctx-header">UNIT: ${u.callsign}</div>
            ${u.parent ? `<div class="ctx-item text-red" onclick="app.ctxAction('unit-unassign', '${id}')">Unassign (Solo)</div>` : `<div class="ctx-item" onclick="app.ctxAction('unit-assign', '${id}')">Assign to Unit...</div>`}
                            <div class="ctx-divider"></div>
                            <div class="ctx-item" onclick="app.ctxAction('unit-radio', '${id}')">Set Radio</div>
                            <div class="ctx-item" onclick="app.ctxAction('unit-callsign', '${id}')">Set Callsign</div>
                            <div class="ctx-item" onclick="app.ctxAction('unit-label', '${id}')">Set Label</div>
                            <div class="ctx-item" onclick="app.ctxAction('unit-waypoint', '${id}')">Set Waypoint</div>
                            <div class="ctx-divider"></div>
                            <div class="ctx-item" onclick="app.ctxAction('unit-duty', '${id}')">Toggle Duty (${u.status === '10-8' ? '10-7' : '10-8'})</div>`;
                } else if (type === 'call') {
                    const c = this.state.calls.find(x => x.docId === id);
                    if (!c) return;
                    const panicText = c.alert === 'RED' ? 'End 10-78' : 'Request 10-78';
                    const backupText = c.alert === 'YELLOW' ? 'End 10-77' : 'Request 10-77';

                    html = `<div class="ctx-header">INCIDENT: ${c.code}</div>
                            <div class="ctx-item" onclick="app.ctxAction('call-radio', '${c.id}')">Set Radio</div>
                            <div class="ctx-item" onclick="app.ctxAction('call-rename', '${c.id}')">Rename Incident</div>
                            <div class="ctx-divider"></div>
                            <div class="ctx-item text-yellow" onclick="app.ctxAction('call-77', '${c.id}')">${backupText}</div>
                            <div class="ctx-item text-red" onclick="app.ctxAction('call-78', '${c.id}')">${panicText}</div>
                            <div class="ctx-divider"></div>
                            <div class="ctx-item" onclick="app.ctxAction('call-code4', '${c.id}')">Code 4 (Clear)</div>`;
                } else if (type === 'incoming') {
                    html = `<div class="ctx-header">PENDING</div>
                            <div class="ctx-item" onclick="app.ctxAction('inc-attach', '${id}')">Attach</div>
                            <div class="ctx-divider"></div>
                            <div class="ctx-item text-red" onclick="app.ctxAction('call-code4', '${id}')">Delete</div>`;
                } else if (type === 'ticker') { // New Ticker Context Menu
                    if (this.state.activePrimaryCalls.length === 0) {
                        html = `<div class="ctx-header">NO ACTIVE CALLS</div>`;
                    } else {
                        // Create context menu items for each active call
                        const activeCallItems = this.state.activePrimaryCalls.map((callId, index) => {
                            const c = this.state.calls.find(c => c.id === callId);
                            if (!c) return '';
                            return `<div class="ctx-header" style="color:var(--text-main); font-size:0.8rem; margin-top: 8px;">${c.title} (Radio ${c.radio})</div>
                                    <div class="ctx-item" onclick="app.ctxAction('ticker-rename', 0, ${index})">Rename</div>
                                    <div class="ctx-item" onclick="app.ctxAction('ticker-radio', 0, ${index})">Set Radio</div>
                                    <div class="ctx-item text-red" onclick="app.ctxAction('ticker-delete', 0, ${index})">Code 4 (Clear)</div>`;
                        }).join('<div class="ctx-divider"></div>');

                        html = activeCallItems;
                    }
                } else if (type === 'call-ticker') {
                    const c = this.state.calls.find(x => x.id == id);
                    if (!c) return;
                    const amIAttached = (c.attached || []).includes(currentUserId);
                    const attachText = amIAttached ? 'Detach' : 'Respond';

                    html = `<div class="ctx-header">INCIDENT: ${c.code}</div>
                            <div class="ctx-item" onclick="app.toggleAttach('${c.id}')">${attachText}</div>
                            <div class="ctx-item" onclick="app.ctxAction('call-rename', '${c.id}')">Rename</div>
                            <div class="ctx-divider"></div>
                            <div class="ctx-item text-red" onclick="app.ctxAction('call-code4', '${c.id}')">Delete</div>`;
                }
                menu.innerHTML = html;
            },

            toggleDotsMenu(e, callDocId) {
                e.stopPropagation();

                // FIX 1: Clear Z-index on all others before showing the new one
                document.querySelectorAll('.dots-dropdown').forEach(el => {
                    el.classList.remove('show');
                    el.closest('.call-card')?.classList.remove('z-active');
                });

                const menu = document.getElementById(`dots-${callDocId}`);
                if (menu) {
                    menu.classList.toggle('show');
                    // FIX 1: Toggle z-index on parent card
                    if (menu.classList.contains('show')) {
                        menu.closest('.call-card')?.classList.add('z-active');
                    } else {
                        menu.closest('.call-card')?.classList.remove('z-active');
                    }
                }
            },

            openModal(type) {
                const overlay = document.getElementById('modal-overlay');
                let content = '';

                if (type === 'new-call') {
                    // Simplified form as requested
                    content = `<div class="modal-content"><div class="modal-title">Create New Call</div><div class="form-group"><label>Call Name</label><input type="text" id="nc-title" placeholder="Description of incident"></div><div class="form-group"><label>Radio Channel (0-11)</label><input type="text" id="nc-radio" placeholder="1" value="1"></div><div class="modal-actions"><button class="btn btn-cancel" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-submit" onclick="app.submitNewCall()">Create Call</button></div></div>`;
                } else if (type === 'new-briefing') {
                    content = `<div class="modal-content"><div class="modal-title">Create Briefing</div><div class="form-group"><label>Bulletin Type</label><select id="nb-type"><option value="SASP">SASP General</option><option value="DEPT">Department Specific</option></select></div><div class="form-group"><label>Title</label><input type="text" id="nb-title"></div><div class="form-group"><label>Description</label><textarea id="nb-desc"></textarea></div><div class="form-group"><label>Image URL (Optional)</label><input type="text" id="nb-img" placeholder="https://..."></div><div class="modal-actions"><button class="btn btn-cancel" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-submit" onclick="app.submitBriefing()">Create</button></div></div>`;
                } else if (type === 'new-warrant') {
                    content = `<div class="modal-content"><div class="modal-title">Create Warrant</div><div class="form-group"><label>Person Name</label><input type="text" id="nw-name"></div><div class="form-group"><label>Citizen ID</label><input type="text" id="nw-cid"></div><div class="form-group"><label>Major Crime</label><input type="text" id="nw-crime"></div><div class="form-group"><label>Linked Report #</label><input type="text" id="nw-report"></div><div class="form-group"><label>Jail Time (Months)</label><input type="number" id="nw-time"></div><div class="form-group"><label>Mugshot URL (Optional)</label><input type="text" id="nw-img"></div><div class="modal-actions"><button class="btn btn-cancel" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-submit" onclick="app.submitWarrant()">Create</button></div></div>`;
                } else if (type === 'new-bolo') {
                    content = `<div class="modal-content"><div class="modal-title">Create BOLO</div><div class="form-group"><label>Vehicle Name/Model</label><input type="text" id="nbo-veh"></div><div class="form-group"><label>Color</label><input type="text" id="nbo-color"></div><div class="form-group"><label>Report #</label><input type="text" id="nbo-report"></div><div class="form-group"><label>Image URL (Optional)</label><input type="text" id="nbo-img"></div><div class="modal-actions"><button class="btn btn-cancel" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-submit" onclick="app.submitBolo()">Create</button></div></div>`;
                } else if (type === 'new-inmate') {
                    content = `<div class="modal-content"><div class="modal-title">Process Inmate</div><div class="form-group"><label>Name</label><input type="text" id="ni-name"></div><div class="form-group"><label>Citizen ID</label><input type="text" id="ni-cid"></div><div class="form-group"><label>Jail Time (Months)</label><input type="number" id="ni-time"></div><div class="form-group"><label>Report #</label><input type="text" id="ni-report"></div><div class="form-group"><label>Photo URL (Optional)</label><input type="text" id="ni-img"></div><div class="modal-actions"><button class="btn btn-cancel" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-submit" onclick="app.submitInmate()">Process</button></div></div>`;
                }
                overlay.innerHTML = content;
                overlay.style.display = 'flex';
                const firstInput = overlay.querySelector('input, textarea, select');
                if (firstInput) setTimeout(() => firstInput.focus(), 52); // Timeout to ensure focus after display
            },

            submitNewCall() {
                const title = document.getElementById('nc-title').value;
                const radio = document.getElementById('nc-radio').value;

                if (!title) return this.showInfoModal("Incident Name/Description is required");

                const newId = Date.now();
                const newCall = {
                    id: newId,
                    code: '10-00',
                    title: title,
                    loc: 'Dispatch Generated', // Hardcoded default
                    attached: [],
                    alert: 'NONE',
                    radio: radio || '1',
                    priority: 'Medium', // Hardcoded default
                    vehicle: 'N/A',
                    direction: 'N/A',
                    timestamp: newId,
                    isPrimary: true,
                    docId: newId
                };

                this.state.calls.unshift(newCall);
                this.addLog(`Call generated: ${title} `);
                document.getElementById('modal-overlay').style.display = 'none';
                this.render();
            },

            render() {
                this.renderUserProfile();
                if (this.state.view === 'DISPATCH') this.renderDispatch();
                else document.getElementById('ticker-bar-container').classList.remove('active'); // Hide ticker bar outside dispatch


                if (this.state.view === 'DASHBOARD') this.renderDashboard(this.state.dashboardSection);
                if (this.state.view === 'MESSAGES') this.renderMessages();
                if (this.state.view === 'MDT') this.renderMdt();
            },

            renderDispatch() {
                if (!this.state.isAuthReady) {
                    document.getElementById('ticker-content').textContent = "System Initializing...";
                    return;
                }

                document.getElementById('ticker-bar-container').classList.add('active'); // Show ticker bar in dispatch


                const availableCont = document.getElementById('list-available');
                const unavailCont = document.getElementById('list-unavailable');
                availableCont.innerHTML = '';
                unavailCont.innerHTML = '';

                const isAttached = (uid) => this.state.calls.some(c => (c.attached || []).includes(uid));

                let unitsUnavailableCount = 0;

                this.state.units
                    .filter(u => this.state.rosterFilter === 'ALL' || u.department === this.state.rosterFilter)
                    .sort((a, b) => a.callsign.localeCompare(b.callsign))
                    .forEach(u => {
                        if (u.parent) return; // Only display parent units or solo units
                        const attached = isAttached(u.id);
                        if (attached) return; // Only display unattached units here

                        const el = this.createUnitEl(u);
                        el.classList.add('anim-fade');
                        if (u.status === '10-8') {
                            availableCont.appendChild(el);
                        }
                        else {
                            unavailCont.appendChild(el);
                            unitsUnavailableCount++;
                        }
                    });

                // Update Active Tab UI
                ['ALL', 'LSPD', 'BCSO', 'SAST'].forEach(filter => {
                    const tab = document.getElementById(`rtab-${filter}`);
                    if (tab) {
                        if (this.state.rosterFilter === filter) tab.classList.add('active');
                        else tab.classList.remove('active');
                    }
                });

                // Collapse the Unavailable section if it's empty
                const unavailHeader = document.getElementById('header-unavailable');
                unavailHeader.style.display = unitsUnavailableCount > 0 ? 'flex' : 'none';
                unavailCont.style.display = unitsUnavailableCount > 0 ? 'flex' : 'none';


                const activeCont = document.getElementById('active-calls-container');
                const incomingCont = document.getElementById('incoming-calls-container');
                activeCont.innerHTML = '';
                incomingCont.innerHTML = '';
                const activeTickerText = [];
                this.state.activePrimaryCalls = []; // Reset active call list for ticker context menu

                this.state.calls
                    .sort((a, b) => b.timestamp - a.timestamp)
                    .forEach(c => {

                        // Separate calls into Active and Incoming
                        const hasAttachedUnits = (c.attached || []).length > 0;

                        // Active: Primary calls with attachments (Include Busy/10-6 markers)
                        const isDisplayedActive = c.isPrimary && hasAttachedUnits;

                        // Incoming: Primary calls with no attachments OR Alert marker calls (10-77/78)
                        // EXCLUDE Busy markers from here to avoid duplication/clutter
                        const isDisplayedIncoming = (c.isPrimary || c.isAlertMarker) && !c.isBusyMarker;

                        // Incoming / Persistent List
                        // User wants calls to REMAIN here even after response.
                        // So we display if it is proper primary call OR alert.


                        if (isDisplayedActive) {
                            // ... (Active Call Card Logic - kept same for main view) ...
                            let alertClass = '';
                            if (c.alert === 'RED') alertClass = 'alert-red';
                            if (c.alert === 'YELLOW') alertClass = 'alert-yellow';

                            const div = document.createElement('div');
                            div.className = `call-card ${alertClass} anim-slide`;
                            div.ondragover = (e) => e.preventDefault();
                            div.ondrop = (e) => this.dropOnCall(e, c.id);
                            div.oncontextmenu = (e) => this.showCtx(e, 'call', c.id);

                            let unitsHtml = '';
                            (c.attached || []).forEach(uid => {
                                const u = this.state.units.find(x => x.id === uid);
                                if (u && !u.parent) unitsHtml += this.renderActiveUnitRow(u, c.attached);
                            });

                            const amIAttached = (c.attached || []).includes(currentUserId);
                            const panicText = c.alert === 'RED' ? 'End 78' : 'Request 78';
                            const backupText = c.alert === 'YELLOW' ? 'End 77' : 'Request 77';

                            let codeColor = 'code-green';
                            if (c.priority === 'High' || c.priority === 'Critical') codeColor = 'code-orange';
                            if (c.priority === 'Critical') codeColor = 'code-red';

                            div.innerHTML = `<div class="call-top"><div class="call-code-box"><span class="call-code-badge ${codeColor}">${c.code}</span><span class="call-title">${c.title}</span></div><div class="call-stats"><div class="stat-badge"><svg class="stat-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg> ${c.attached.length}</div><div class="stat-badge"><svg class="stat-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C7.58 2 4 4.24 4 7v10c0 2.76 3.58 5 8 5s8-2.24 8-5V7c0-2.76-3.58-5-8-5zm0 2c2.42 0 4.68.67 6.12 1.76L10.24 13.62 5.88 5.76C7.32 4.67 9.58 4 12 4z"/></svg> ${c.radio || '-'}</div><div style="position:relative;"><button class="dots-menu-btn" onclick="app.toggleDotsMenu(event, '${c.id}')">⋮</button><div id="dots-${c.id}" class="dots-dropdown"><div class="ctx-item" onclick="app.ctxAction('call-77', '${c.id}')">${backupText}</div><div class="ctx-item" onclick="app.ctxAction('call-78', '${c.id}')">${panicText}</div><div class="ctx-item" onclick="app.ctxAction('call-radio', '${c.id}')">Change Radio</div><div class="ctx-item" onclick="app.ctxAction('call-code4', '${c.id}')">Code-4</div><div class="ctx-item" onclick="app.ctxAction('call-rename', '${c.id}')">Rename</div></div></div></div></div><div class="call-details-loc">📍 ${c.loc}</div><div class="attached-units">${unitsHtml || '<div class="attached-placeholder">Drag units here</div>'}</div><div class="call-actions"><button class="btn-attach ${amIAttached ? 'active' : ''}" onclick="app.toggleAttach('${c.id}')">${amIAttached ? 'DETACH' : 'ATTACH'}</button></div>`;
                            activeCont.appendChild(div);
                        }

                        if (isDisplayedIncoming) {
                            // INCOMING / PENDING LIST (Now Persistent)
                            const div = document.createElement('div');

                            let alertClass = '';
                            if (c.alert === 'RED') alertClass = 'alert-red';
                            if (c.alert === 'YELLOW') alertClass = 'alert-yellow';

                            div.className = `incoming-card ${alertClass} anim-slide`;
                            div.ondragover = (e) => e.preventDefault();
                            div.ondrop = (e) => this.dropOnCall(e, c.id);
                            div.oncontextmenu = (e) => this.showCtx(e, 'incoming', c.id);

                            let codeColor = 'code-green';
                            if (c.priority === 'High') codeColor = 'code-orange';
                            if (c.priority === 'Critical') codeColor = 'code-red';

                            // Logic to display Detach if already attached
                            const amIAttached = (c.attached || []).includes(currentUserId);
                            const buttonText = amIAttached ? "DETACH" : (c.isAlertMarker ? "RESPOND ALERT" : "Respond");
                            const buttonClass = amIAttached ? "btn-respond active" : "btn-respond";

                            // Stats Logic
                            const attachedCount = (c.attached || []).length;
                            const durationMs = Date.now() - c.timestamp;
                            const durationMin = Math.floor(durationMs / 60000);
                            const durationStr = durationMin + 'm';

                            div.innerHTML = `<div class="inc-header"><div style="display:flex; align-items:center;"><span class="inc-code ${codeColor}">${c.code}</span><span class="inc-title">${c.title}</span></div><button class="${buttonClass}" onclick="app.toggleAttach('${c.id}')">${buttonText}</button></div > <div class="inc-grid"><div class="inc-info-item"><svg class="icon-svg" viewBox="0 0 24 24"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" /></svg><span>${durationStr}</span></div><div class="inc-info-item"><svg class="icon-svg" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" /></svg><span>${attachedCount} Units</span></div><div class="inc-info-item"><svg class="icon-svg" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5-2.5 2.5-2.5 2.5z" /></svg><span>${c.loc}</span></div><div class="inc-info-item"><svg class="icon-svg" viewBox="0 0 24 24"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z" /></svg><span>${c.vehicle || 'Unknown'}</span></div></div>`;
                            incomingCont.appendChild(div);
                        }

                        // Also add to ticker if it's a primary call or highly relevant
                        // "Active Incidents" mode: Display if any unit is attached
                        if (c.isPrimary && (c.attached || []).length > 0) {
                            // REMOVED onclick redirect as requested
                            activeTickerText.push(`<span class="ticker-item" oncontextmenu="app.showCtx(event, 'call-ticker', '${c.id}')">[R${c.radio || '??'}] ${c.title}</span>`);
                        }
                    });

                // Update the ticker with simplified format
                document.getElementById('ticker-content').innerHTML = activeTickerText.length > 0 ? activeTickerText.join(' <span style="opacity:0.5; margin:0 10px;">•</span> ') : "System Online. Monitoring frequencies...";
            },

            renderLabels(labelStr) { if (!labelStr) return ''; return labelStr.split(',').map(s => `<span class="unit-label-tag">${s.trim()}</span>`).join(' '); },
            createUnitEl(u) {
                const div = document.createElement('div');
                div.className = `unit-row`;
                if (u.status === '10-8') div.classList.add('st-8');
                else if (u.status === '10-6') div.classList.add('st-6');
                else div.classList.add('st-7');
                div.draggable = true;
                div.ondragstart = (e) => this.dragStart(e, u.id);
                div.ondragend = (e) => this.dragEnd(e);
                div.ondrop = (e) => this.dropOnUnit(e, u.id);
                div.oncontextmenu = (e) => this.showCtx(e, 'unit', u.id);

                // SVG for shield/unit icon (Fixed truncated path)
                const unitIcon = `<svg class="unit-badge-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zM12 7c1.4 0 2.8 1.1 2.8 2.5V11c.6 0 1.2.6 1.2 1.2v3.5c0 .7-.6 1.3-1.2 1.3H9.2c-.6 0-1.2-.6-1.2-1.2v-3.5c0-.7.6-1.2 1.2-1.2V9.5C9.2 8.1 10.6 7 12 7zm0 1c-.8 0-1.5.7-1.5 1.5V11h3V9.5c0-.8-.7-1.5-1.5-1.5z" /></svg>`;

                div.innerHTML = `<div class="unit-left">${unitIcon} <span class="unit-callsign-box">${u.callsign}</span>${this.renderLabels(u.label)} <span class="unit-name">${u.name}</span></div>${u.status === '10-8' ? `<div class="unit-right"><span class="unit-radio">${u.radio}</span></div>` : ''} `;

                const children = this.state.units.filter(child => child.parent === u.id);
                if (children.length > 0) {
                    const container = document.createElement('div');
                    container.appendChild(div);
                    children.forEach(child => {
                        const childDiv = document.createElement('div');
                        childDiv.className = 'unit-row ride-along';
                        childDiv.draggable = true;
                        childDiv.ondragstart = (e) => this.dragStart(e, child.id);
                        childDiv.oncontextmenu = (e) => this.showCtx(e, 'unit', child.id);
                        // SVG for shield/unit icon (child, slightly smaller in container)
                        const childIcon = `<svg class="unit-badge-icon" style="width:16px;" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zM12 7c1.4 0 2.8 1.1 2.8 2.5V11c.6 0 1.2.6 1.2 1.2v3.5c0 .7-.6 1.3-1.2 1.3H9.2c-.6 0-1.2-.6-1.2-1.2v-3.5c0-.7.6-1.2 1.2-1.2V9.5C9.2 8.1 10.6 7 12 7zm0 1c-.8 0-1.5.7-1.5 1.5V11h3V9.5c0-.8-.7-1.5-1.5-1.5z" /></svg>`;
                        childDiv.innerHTML = `<div class="unit-left"><span style="opacity:0.5; margin-right:4px;">↳</span>${childIcon} <span class="unit-callsign-box" style="font-size:0.85em; min-width:35px;">${child.callsign}</span>${this.renderLabels(child.label)} <span class="unit-name" style="font-size:0.9em;">${child.name}</span></div><div class="unit-right"><span class="unit-radio">${child.radio}</span></div>`;
                        container.appendChild(childDiv);
                    });
                    return container;
                }
                return div;
            },
            renderActiveUnitRow(u, attachedSet) {
                const children = this.state.units.filter(child => child.parent === u.id && attachedSet.includes(child.id));

                // SVG for shield/unit icon (parent)
                const unitIcon = `<svg class="unit-badge-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zM12 7c1.4 0 2.8 1.1 2.8 2.5V11c.6 0 1.2.6 1.2 1.2v3.5c0 .7-.6 1.3-1.2 1.3H9.2c-.6 0-1.2-.6-1.2-1.2v-3.5c0-.7.6-1.2 1.2-1.2V9.5C9.2 8.1 10.6 7 12 7zm0 1c-.8 0-1.5.7-1.5 1.5V11h3V9.5c0-.8-.7-1.5-1.5-1.5z" /></svg>`;

                let html = `<div class="attached-row" draggable="true" ondragstart="app.dragStart(event, '${u.id}')" ondrop="app.dropOnUnit(event, '${u.id}')" ondragover="event.preventDefault()" oncontextmenu="app.showCtx(event, 'unit', '${u.id}')"><div class="unit-left">${unitIcon}<span class="unit-callsign-box">${u.callsign}</span>${this.renderLabels(u.label)}<span class="unit-name">${u.name}</span></div><div class="unit-right"><span class="unit-radio">${u.radio}</span></div></div>`;

                children.forEach(c => {
                    // SVG for shield/unit icon (child, slightly smaller in container)
                    const childIcon = `<svg class="unit-badge-icon" style="width:16px;" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zM12 7c1.4 0 2.8 1.1 2.8 2.5V11c.6 0 1.2.6 1.2 1.2v3.5c0 .7-.6 1.3-1.2 1.3H9.2c-.6 0-1.2-.6-1.2-1.2v-3.5c0-.7.6-1.2 1.2-1.2V9.5C9.2 8.1 10.6 7 12 7zm0 1c-.8 0-1.5.7-1.5 1.5V11h3V9.5c0-.8-.7-1.5-1.5-1.5z" /></svg>`;

                    // Changed render for ridealongs to include radio
                    html += `<div class="attached-row child" draggable="true" ondragstart="app.dragStart(event, '${c.id}')" oncontextmenu="app.showCtx(event, 'unit', '${c.id}')"><div class="unit-left"><span style="opacity:0.5; margin-right:4px;">↳</span>${childIcon}<span class="unit-callsign-box" style="font-size:0.85em; min-width:35px;">${c.callsign}</span>${this.renderLabels(c.label)}<span class="unit-name">${c.name}</span></div><div class="unit-right"><span class="unit-radio">${c.radio}</span></div></div>`;
                });
                return html;
            },

            // --- MESSAGING LOGIC ---

            renderMessages() {
                const msgList = document.getElementById('msg-channel-list');
                const dmList = document.getElementById('msg-dm-list');
                const chatBody = document.getElementById('msg-chat-body');
                const chatTitle = document.getElementById('msg-header-title');

                if (!msgList || !dmList || !chatBody) return;

                const currentUser = this.state.currentUserUnit;
                const activeId = this.state.messages.activeChannelId;

                // 1. Render Network Channels
                msgList.innerHTML = this.state.messages.channels.map(c => {
                    const isLocked = c.type === 'dept' && currentUser.department !== c.department && c.department !== 'ALL';
                    const isActive = c.id === activeId;
                    const icon = c.icon || 'fas fa-hashtag';

                    return `
                        <div class="msg-channel-btn ${isActive ? 'active' : ''} ${isLocked ? 'locked' : ''}" 
                             onclick="app.selectChannel('${c.id}')">
                            <i class="${icon}"></i> ${c.name} 
                            ${isLocked ? '<i class="fas fa-lock" style="margin-left:auto; opacity:0.5;"></i>' : ''}
                        </div>
                    `;
                }).join('');

                // 2. Render DMs
                const term = this.state.messages.dmSearchTerm.toLowerCase();
                const fullRoster = this.state.mdt.mockOfficers || [];
                const historyKeys = Object.keys(this.state.messages.history);

                // Identify users with whom we have an active history
                const activeDmUserIds = new Set();
                historyKeys.forEach(k => {
                    if (k.startsWith('dm-')) {
                        const pts = k.split('-');
                        // Format: dm-id1-id2. We want the ID that isn't ours.
                        if (String(pts[1]) === String(currentUser.id)) activeDmUserIds.add(String(pts[2]));
                        else if (String(pts[2]) === String(currentUser.id)) activeDmUserIds.add(String(pts[1]));
                    }
                });

                const filteredUsers = fullRoster.filter(u => {
                    if (String(u.id) === String(currentUser.id)) return false; // Hide self

                    // Logic:
                    // 1. If searching, show Name/Callsign matches.
                    // 2. If NOT searching, show ONLY:
                    //    a. Users we have history with.
                    //    b. The user of the currently open chat (even if empty).

                    if (term.length > 0) {
                        const nameMatch = u.name.toLowerCase().includes(term);
                        const callsignMatch = u.callsign.toLowerCase().includes(term);
                        return nameMatch || callsignMatch;
                    } else {
                        // Not searching - show active history or current empty chat
                        const hasHistory = activeDmUserIds.has(String(u.id));
                        const dmId = this.getDmId(currentUser.id, u.id);
                        const isCurrent = dmId === activeId;
                        return hasHistory || isCurrent;
                    }
                });

                dmList.innerHTML = filteredUsers.map(u => {
                    const dmId = this.getDmId(currentUser.id, u.id);
                    const isActive = dmId === activeId;

                    return `
                        <div class="msg-user-item ${isActive ? 'active' : ''}" onclick="app.selectChannel('${dmId}')">
                           <div style="width:32px; height:32px; background:rgba(255,255,255,0.1); border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:bold; color:var(--accent-primary);">
                               ${u.callsign.substring(0, 2)}
                           </div>
                           <div style="display:flex; flex-direction:column;">
                               <span style="font-weight:700; font-size:0.9rem;">${u.name}</span>
                               <span style="font-size:0.75rem; color:var(--text-muted);">${u.department || 'Officer'}</span>
                           </div>
                        </div>
                    `;
                }).join('');

                if (filteredUsers.length === 0) {
                    const emptyText = term.length > 0 ? "No officers found" : "No active DMs";
                    dmList.innerHTML = `<div style="padding:20px; text-align:center; opacity:0.5; font-size:0.85rem;">${emptyText}<br><span style="font-size:0.75rem; opacity:0.7">Search to start a chat</span></div>`;
                }

                // 3. Render Active Chat
                if (!activeId) {
                    chatBody.innerHTML = '<div style="display:flex; height:100%; align-items:center; justify-content:center; opacity:0.3; font-size:1.5rem;">Select a channel</div>';
                    chatTitle.textContent = "SELECT CHANNEL";
                    return;
                }

                // Determine Channel Name
                let chanName = "Unknown";
                const staticChan = this.state.messages.channels.find(c => c.id === activeId);
                if (staticChan) chanName = staticChan.name;
                else {
                    if (activeId.startsWith('dm-')) {
                        const pts = activeId.split('-');
                        const otherId = String(pts[1]) === String(currentUser.id) ? pts[2] : pts[1];
                        const otherUser = fullRoster.find(u => String(u.id) === String(otherId));
                        chanName = otherUser ? `DM: ${otherUser.rank} ${otherUser.name}` : "Direct Message";
                    }
                }

                chatTitle.textContent = chanName;

                // Get Messages
                const history = this.state.messages.history[activeId] || [];
                chatBody.innerHTML = history.map(msg => {
                    const isOwn = String(msg.senderId) === String(currentUser.id);
                    const isSystem = msg.type === 'system';

                    if (isSystem) {
                        return `<div style="text-align:center; margin:10px 0; font-size:0.8rem; color:var(--text-muted); padding:5px; border-bottom:1px solid rgba(255,255,255,0.05);">${msg.content}</div>`;
                    }

                    // Tag highlighting
                    let content = msg.content;
                    // Replace @pattern with highlighted span
                    content = content.replace(/@(\w+)/g, '<span class="msg-tag">@$1</span>');

                    return `
                        <div class="msg-bubble ${isOwn ? 'msg-bubble-own' : 'msg-bubble-other'}">
                            <div class="msg-meta">
                                <span>${isOwn ? 'You' : msg.senderCallsign}</span>
                                <span style="font-weight:400;">${msg.timestamp}</span>
                            </div>
                            <div>${content}</div>
                        </div>
                    `;
                }).join('');

                // Auto Scroll
                chatBody.scrollTop = chatBody.scrollHeight;
            },

            getDmId(u1, u2) {
                const sorted = [String(u1), String(u2)].sort();
                return `dm-${sorted[0]}-${sorted[1]}`;
            },

            selectChannel(id) {
                const currentUser = this.state.currentUserUnit;

                // Access Check for Static Channels
                const staticChan = this.state.messages.channels.find(c => c.id === id);
                if (staticChan) {
                    if (staticChan.type === 'dept' && currentUser.department !== staticChan.department) {
                        return this.showInfoModal(`Access Denied: This channel is restricted to ${staticChan.department} personnel only.`);
                    }
                }

                this.state.messages.activeChannelId = id;
                this.renderMessages();

                // Focus input
                setTimeout(() => {
                    const inp = document.getElementById('msg-input');
                    if (inp) inp.focus();
                }, 100);
            },

            filterDmUsers(val) {
                this.state.messages.dmSearchTerm = val;
                this.renderMessages();
            },

            sendMessage() {
                const inp = document.getElementById('msg-input');
                const content = inp.value.trim();
                const activeId = this.state.messages.activeChannelId;
                const currentUser = this.state.currentUserUnit;

                if (!content || !activeId) return;

                // Add Message
                if (!this.state.messages.history[activeId]) this.state.messages.history[activeId] = [];

                const newMsg = {
                    id: Date.now(),
                    senderId: currentUser.id,
                    senderName: currentUser.name,
                    senderCallsign: currentUser.callsign,
                    content: content,
                    timestamp: getTimestamp(),
                    type: 'text'
                };

                this.state.messages.history[activeId].push(newMsg);
                inp.value = '';
                this.renderMessages();
            }
        };

        window.onload = () => app.init();
