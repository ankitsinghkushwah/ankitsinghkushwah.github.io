// globals
var DEFAULT_TAB = 'about';
var CurrentTab = null;      // name of the tab being shown (or loaded)
var LoadId = 0;             // increases with every load, so that outdated ones can be ignored
var IsSwitchingTab = false; // true while the slide animation is running

// document load
$(document).ready(function() {       

    // init controls
    $('#menu-about').click(function() {
        MenuClick(this);
    });
    $('#menu-personal_projects').click(function() {
        MenuClick(this);
    });
    $('#menu-shipped_games').click(function() {
        MenuClick(this);
    });
    $('#menu-game_jam_projects').click(function() {
        MenuClick(this);
    });
    $('#menu-resume').click(function() {
        MenuClick(this);
    });
    $('#menu-contact').click(function() {
        MenuClick(this);
    });
    
    // links inside a page to another tab, such as href="#shipped_games"
    $('#content').on('click', 'a[href^="#"]', function(event) {
        if(event.ctrlKey || event.metaKey || event.shiftKey) return; // opening in a new browser tab
        event.preventDefault();
        MenuClick($('#menu-' + this.getAttribute('href').slice(1))[0]);
    });

    $('#overlay_close').click(function() {
       CloseOverlay(); 
    });
    
    
    InitSwipeNavigation();

    // read the page's hash fragment and load the relevant page
    var tab = TabFromHash();
    history.replaceState(null, '', '#' + tab);
    ShowTab(tab);

    // browser back/forward buttons
    window.onpopstate = function() {
        ShowTab(TabFromHash());
    };
});

// Add this new function
function InitializeYouTubePlayer() {
    // Only initialize if we're on the personal_projects page and thumbnails exist
    if ($('.demo-thumbnails .thumb').length > 0) {
        var firstThumb = $('.demo-thumbnails .thumb').first();
        var firstVideoId = firstThumb.attr('data-video-id');
        
        if (firstVideoId) {
            $('#main-demo-iframe').attr(
                'src', 
                'https://www.youtube.com/embed/' + firstVideoId + '?rel=0'
            );
            firstThumb.addClass('selected');
        }
        
        // Thumbnail click handler - use event delegation since elements exist now
        $('.demo-thumbnails').on('click', '.thumb', function() {
            var videoId = $(this).attr('data-video-id');
            var iframe = $('#main-demo-iframe');
            
            iframe.attr('src', 'https://www.youtube.com/embed/' + videoId + '?autoplay=1&rel=0');
            
            $('.demo-thumbnails .thumb').removeClass('selected');
            $(this).addClass('selected');
        });
    }
}


// make sure the active menu border aligns properly after resizing the browser
$(window).resize(function() {
    AlignActiveMenuItem(false);
});

// name of the tab in the URL, or the default one if it is missing or unknown
function TabFromHash()
{
    var tab = window.location.hash.replace('#', '');
    var exists = $('#menu li').filter(function() { return this.id === 'menu-' + tab; }).length > 0;
    return exists ? tab : DEFAULT_TAB;
}

// show a tab straight away, without the slide animation
function ShowTab(tab)
{
    if(tab === CurrentTab) return;

    SetActiveMenuItem(tab, false);
    LoadContent(tab, false);
}

function SetActiveMenuItem(tab, animate)
{
    CurrentTab = tab;
    $('#menu .active').removeClass('active');
    $('#menu-' + tab).addClass('active');
    AlignActiveMenuItem(animate);
}

function AlignActiveMenuItem(animate)
{
    var item = $('#menu .active');
    if(!item.length) return;

    // desktop: move the line under the active menu item
    var duration = animate ? 650 : 0;
    $('#active-border').stop(true).css('top', item.offset().top + item.height()).animate({
        left: item.offset().left,
        width: item.width()
    }, { duration: duration, queue: false });

    // small screens: the menu is a scrollable strip, so bring the active item to its center
    var strip = $('#menu ul');
    var itemLeft = item.offset().left - strip.offset().left + strip.scrollLeft();
    strip.stop(true).animate({
        scrollLeft: itemLeft - (strip.width() - item.outerWidth()) / 2
    }, { duration: animate ? 300 : 0, queue: false });
}

function LoadContent(tab, animate, toRight)
{
    var loadId = ++LoadId;
    var content = $('#content');
    var request = $.get('content/' + tab + '.html');

    // calls back with the page's HTML, unless another tab was opened in the meantime
    function WhenLoaded(callback)
    {
        request.always(function() {
            if(loadId !== LoadId) return;
            var loaded = request.state() === 'resolved';
            callback(loaded ? request.responseText : '<p>This page could not be loaded. Please check your connection and try again.</p>');
        });
    }

    // clean up after an animation that was interrupted
    content.stop(true).css({ left: 0, opacity: 1 });
    IsSwitchingTab = animate;

    if(!animate)
    {
        WhenLoaded(function(html) {
            content.html(html);
            InitializeYouTubePlayer();
        });
        return;
    }

    // slide the old content out, then the new content in from the other side
    var offset = toRight ? -75 : 75;
    content.animate({ opacity: 0, left: offset }, { duration: 300, queue: false, complete: function() {
        WhenLoaded(function(html) {
            content.html(html).css('left', -offset);
            window.scrollTo(0, 0);
            InitializeYouTubePlayer();
            content.animate({ opacity: 1, left: 0 }, { duration: 300, queue: false, complete: function() {
                IsSwitchingTab = false;
            }});
        });
    }});
}

function MenuClick(sender)
{
    var tab = sender.id.replace('menu-', '');

    // prevent menu switch while the previous one is still animating
    if(IsSwitchingTab || tab === CurrentTab) return;

    var toRight = $(sender).index() > $('#menu .active').index();
    SetActiveMenuItem(tab, true);
    location.hash = '#' + tab; // for bookmarks and the back button
    LoadContent(tab, true, toRight);
}

// swipe left for the next tab, right for the previous one
function InitSwipeNavigation()
{
    var MIN_DISTANCE = 50;   // px
    var MAX_DURATION = 800;  // ms
    var DIRECTION_LOCK = 10; // px of movement after which a touch counts as a swipe or a scroll
    var SCREEN_EDGE = 24;    // px, left alone for the phone's own back/forward gesture
    var start = null;

    function OnTouchStart(event)
    {
        start = null;

        var isZoomed = window.visualViewport && window.visualViewport.scale > 1.05;
        // these scroll sideways themselves
        var isScroller = $(event.target).closest('#menu, .demo-thumbnails').length > 0;
        if(event.touches.length !== 1 || isZoomed || isScroller) return;

        var touch = event.touches[0];
        if(touch.clientX < SCREEN_EDGE || touch.clientX > window.innerWidth - SCREEN_EDGE) return;

        start = { x: touch.clientX, y: touch.clientY, time: Date.now(), locked: false };
    }

    function OnTouchMove(event)
    {
        if(!start || start.locked) return;

        var x = Math.abs(event.touches[0].clientX - start.x);
        var y = Math.abs(event.touches[0].clientY - start.y);
        if(Math.max(x, y) < DIRECTION_LOCK) return;

        if(x > y) start.locked = true;
        else start = null; // scrolling the page
    }

    function OnTouchEnd(event)
    {
        var from = start;
        start = null;
        if(!from || Date.now() - from.time > MAX_DURATION) return;

        var x = event.changedTouches[0].clientX - from.x;
        var y = event.changedTouches[0].clientY - from.y;
        if(Math.abs(x) < MIN_DISTANCE || Math.abs(x) < Math.abs(y) * 1.5) return;

        var active = $('#menu .active');
        var target = x < 0 ? active.next() : active.prev();
        if(target.length) MenuClick(target[0]);
    }

    var options = { passive: true };
    document.addEventListener('touchstart', OnTouchStart, options);
    document.addEventListener('touchmove', OnTouchMove, options);
    document.addEventListener('touchend', OnTouchEnd, options);
    document.addEventListener('touchcancel', function() { start = null; }, options);
}
